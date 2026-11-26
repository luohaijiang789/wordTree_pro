"""Read Codex quota and sleep until reset, then resume this existing thread.

Uses the existing local Codex login; never reads/prints auth files or starts a
new thread. Run `arm` only after committing work and preparing a checkpoint.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import selectors
import shutil
import signal
import subprocess
import time
from uuid import UUID

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / '.runtime/quota/wake.json'
THRESHOLD = 95  # used percentage; leaves approximately 5% remaining
PROMPT = (
    '额度等待已结束。先运行 python3 scripts/codex_quota.py status 确认真实额度，'
    '再读取 docs/checkpoint.md、检查 Git，继续当前未完成的内容深化任务。'
    '仅继续用户最新要求的通用横向树、able合并与精简顶部，先完成交接中未通过的加载回归和候选部署；不扩词、不做账号；docs/checkpoint.md 最后的紧急交接覆盖前文任务。可按用户最新授权并行使用受限的本机 Claude Code 协作者，先读取后台任务状态与隔离草稿，不重复启动，不新增 Codex 代理。'
    '每个子阶段审计、测试、更新交接并本地 Git 提交。'
    '剩余约 10% 时准备收尾，约 5% 时提交后 arm 并启动配额等待服务，再结束当前回合。'
    '不因本消息扩大到其他未授权阶段；用户最新指令优先。'
)


class QuotaError(RuntimeError):
    pass


def read_quota(codex: str, timeout: float = 25) -> dict:
    process = subprocess.Popen(
        [codex, 'app-server', '--stdio'], stdin=subprocess.PIPE,
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, start_new_session=True,
        bufsize=0,
    )
    selector = selectors.DefaultSelector()
    selector.register(process.stdout, selectors.EVENT_READ)
    buffer = b''
    deadline = time.monotonic() + timeout

    def send(value):
        process.stdin.write((json.dumps(value) + '\n').encode())
        process.stdin.flush()

    try:
        send({'id': 1, 'method': 'initialize', 'params': {
            'clientInfo': {'name': 'wordtree_quota', 'version': '1.0.0'},
            'capabilities': {'experimentalApi': True}}})
        while time.monotonic() < deadline:
            if not selector.select(max(0, deadline - time.monotonic())):
                break
            data = os.read(process.stdout.fileno(), 65536)
            if not data:
                break
            buffer += data
            while b'\n' in buffer:
                line, buffer = buffer.split(b'\n', 1)
                message = json.loads(line)
                if message.get('id') in (1, 2) and 'error' in message:
                    raise QuotaError('Codex quota RPC was rejected; private details withheld')
                if message.get('id') == 1:
                    send({'method': 'initialized'})
                    send({'id': 2, 'method': 'account/rateLimits/read'})
                elif message.get('id') == 2:
                    return normalize_quota(message['result'])
        raise QuotaError('Codex quota RPC timed out; no quota inferred')
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        raise QuotaError('Codex quota response unavailable or invalid') from error
    finally:
        selector.close()
        # Only the process group we just created; never stop the shared daemon.
        try:
            os.killpg(process.pid, signal.SIGTERM)
            process.wait(timeout=3)
        except ProcessLookupError:
            process.wait()
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
        for stream in (process.stdin, process.stdout):
            stream.close()


def normalize_quota(result):
    limits = (result.get('rateLimitsByLimitId') or {}).get('codex') or result.get('rateLimits')
    if not limits or limits.get('limitId') not in ('codex', None):
        raise QuotaError('Expected Codex quota bucket is unavailable')
    windows = []
    for role in ('primary', 'secondary'):
        window = limits.get(role)
        if window is None:
            continue
        used, duration, reset = (window.get(k) for k in ('usedPercent', 'windowDurationMins', 'resetsAt'))
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in (used, duration, reset)):
            raise QuotaError('Quota window fields are unavailable')
        if not 0 <= used <= 100 or duration <= 0 or reset <= 0:
            raise QuotaError('Invalid quota window')
        windows.append({'role': role, 'used_percent': used, 'remaining_percent': 100 - used,
                        'duration_minutes': duration, 'resets_at': reset,
                        'resets_at_utc': datetime.fromtimestamp(reset, timezone.utc).isoformat()})
    if not any(w['duration_minutes'] == 300 for w in windows):
        raise QuotaError('Five-hour quota window unavailable; refusing to guess')
    return {'checked_at_utc': datetime.now(timezone.utc).isoformat(), 'windows': windows,
            'limit_reached': limits.get('rateLimitReachedType'),
            'spend_control_reached': bool(limits.get('spendControlReached', False))}


def wake_deadline(quota, now):
    blocked = [w['resets_at'] for w in quota['windows'] if w['used_percent'] >= THRESHOLD]
    if quota['spend_control_reached']:
        raise QuotaError('Spending restriction cannot be cleared by waiting for a quota window')
    if quota['limit_reached'] and not blocked:
        raise QuotaError('An unclassified limit blocks automatic resumption')
    # Add a small guard; after the time passes, always fetch fresh quota again.
    return max(now, max(blocked) + 30) if blocked else None


def save(state, path=STATE):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = path.with_suffix('.tmp')
    with open(temporary, 'w', opener=lambda p, flags: os.open(p, flags, 0o600)) as stream:
        json.dump(state, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
    os.chmod(temporary, 0o600)
    temporary.replace(path)


def arm(thread_id, codex, *, path=STATE):
    try:
        UUID(thread_id)
    except (ValueError, TypeError, AttributeError) as error:
        raise QuotaError('An explicit valid current thread ID is required') from error
    quota = read_quota(codex)
    deadline = wake_deadline(quota, time.time())
    if deadline is None:
        raise QuotaError('Quota is above the pause threshold; keep working instead of arming a sleep')
    if path.exists() and json.loads(path.read_text()).get('status') in ('armed', 'waiting', 'dispatching'):
        raise QuotaError('A wake is already armed; inspect or cancel it before replacing')
    state = {'status': 'armed', 'thread_id': thread_id, 'codex': codex,
             'wake_not_before': deadline, 'quota': quota}
    save(state, path)
    return state


def dispatch(state, path=STATE):
    # Persist before the external mutation. An uncertain/crashed dispatch is never
    # retried automatically, which avoids duplicate queued continuation prompts.
    state['status'] = 'dispatching'
    save(state, path)
    try:
        result = subprocess.run([state['codex'], 'queue', '--thread', state['thread_id'],
            '--message', PROMPT, '--resume'], cwd=ROOT, capture_output=True, text=True, timeout=45)
    except (OSError, subprocess.TimeoutExpired):
        state['status'] = 'dispatch_uncertain'
    else:
        # queue can exit 0 when resumption fails. Do not call that success.
        output = (result.stdout + result.stderr).lower()
        state['status'] = 'resume_requested' if result.returncode == 0 and not any(
            marker in output for marker in ('warning', 'failed', 'error')) else 'dispatch_needs_attention'
    state['dispatch_checked_at_utc'] = datetime.now(timezone.utc).isoformat()
    save(state, path)
    return state['status']


def wait(path=STATE):
    import fcntl
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with (path.parent / 'wait.lock').open('w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise QuotaError('Another quota waiter is already running') from error
        failures = 0
        while True:
            state = json.loads(path.read_text())
            if state['status'] not in ('armed', 'waiting'):
                return state['status']
            delay = state['wake_not_before'] - time.time()
            if delay > 0:
                state['status'] = 'waiting'
                save(state, path)
                time.sleep(min(60, delay))
                continue
            try:
                quota = read_quota(state['codex'])
                deadline = wake_deadline(quota, time.time())
            except QuotaError:
                failures += 1
                if failures >= 12:
                    state['status'] = 'quota_unavailable'
                    save(state, path)
                    raise
                time.sleep(60)
                continue
            failures = 0
            state['quota'] = quota
            if deadline is not None:
                state['wake_not_before'] = max(time.time() + 60, deadline)
                save(state, path)
                continue
            return dispatch(state, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['status', 'arm', 'wait', 'cancel', 'state'])
    parser.add_argument('--thread', default=os.environ.get('CODEX_THREAD_ID'))
    args = parser.parse_args()
    try:
        if args.command == 'status':
            codex = shutil.which('codex')
            if not codex:
                raise QuotaError('Codex CLI not found')
            print(json.dumps(read_quota(codex), ensure_ascii=False, indent=2))
        elif args.command == 'arm':
            codex = shutil.which('codex')
            if not codex:
                raise QuotaError('Codex CLI not found')
            print(json.dumps(arm(args.thread, codex), ensure_ascii=False, indent=2))
        elif args.command == 'wait':
            print(wait())
        elif args.command == 'state':
            print(STATE.read_text() if STATE.exists() else '{"status":"not_armed"}')
        else:
            import fcntl
            STATE.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            with (STATE.parent / 'wait.lock').open('w') as lock:
                try:
                    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError as error:
                    raise QuotaError('Stop wordtree-quota-wake before cancelling its state') from error
                if STATE.exists():
                    state = json.loads(STATE.read_text())
                    if state.get('status') == 'dispatching':
                        raise QuotaError('Dispatch may already be in progress; inspect daemon before cancelling')
                    state['status'] = 'cancelled'
                    save(state)
            print('cancelled')
    except (QuotaError, OSError, ValueError) as error:
        if isinstance(error, QuotaError):
            parser.exit(1, f'{error}\n')
        parser.exit(1, 'Quota operation failed; private details withheld\n')


if __name__ == '__main__':
    main()
