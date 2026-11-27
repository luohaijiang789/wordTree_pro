"""Background audit/fix worker for generated root lesson packages.

Copies one package at a time into an isolated work directory, asks a headless
Claude Code session to fix only high-confidence factual/morphological/grammar
errors, validates the result, and only then copies it back. It never publishes,
creates review receipts, or touches the database.
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / '.runtime/root-audit'
WORK = RUNTIME / 'work'
REJECTED = RUNTIME / 'rejected'
LOG = RUNTIME / 'worker.log'
STATUS = RUNTIME / 'status.json'
STATE = RUNTIME / 'state.json'
STOP = RUNTIME / 'STOP'
LOCK = RUNTIME / 'worker.lock'
VALIDATE = ROOT / 'scripts/validate_learning.py'
VENV = ROOT / '.venv/bin/python'
CLAUDE = shutil.which('claude') or '/home/admin/.npm-global/bin/claude'
PACKAGE_GLOB = 'data/editorial/roots/**/*.v[1-9]*.json'


def log(message):
    stamp = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    line = f'{stamp} {message}'
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open('a') as stream:
        stream.write(line + '\n')


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def load_state():
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {'audited': {}, 'failed': {}}


def save_state(state):
    write_json(STATE, state)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def packages():
    return sorted(path for path in ROOT.glob(PACKAGE_GLOB) if '.review.' not in path.name)


def validate(path):
    result = subprocess.run([str(VENV), str(VALIDATE), str(path)], text=True,
                            capture_output=True)
    if result.returncode:
        return False, (result.stdout + result.stderr)[-3000:]
    try:
        report = json.loads(result.stdout)
    except ValueError:
        return False, (result.stdout + result.stderr)[-3000:]
    if report.get('status') != 'structure-valid-not-published' or not report.get('topics'):
        return False, result.stdout[-3000:]
    return True, result.stdout


PROMPT = """你是一名严格的英语词源与教学审校员。只审校这一个 WordTree 课程 JSON 文件：
__FILE__

只允许编辑这个文件；不要改代码、数据库、review、inventory，不要发布。不设固定词数：以这个词根/词缀为点，凡确属本族且有教学价值的词都可以保留或补充；通常 10-20 个，稀有形式少一些。如果当前明显偏少且有把握，可以补词；不要为凑数硬加，也不要把本来能收的词删掉。新增词必须同时加入 senses、teaching，并在 tree 中加单词叶子节点和一条边。若发现某个单词明显不属于本族，可以删除并同步 tree，但必须保持单根、单父、n-1 边、全部可达。按语义/构词规则组织，让学习者能由一个核心记住一组词；系统上限 40 词/63 边。

逐词检查并只修高置信度错误：
1. 词根/词缀归属：modern_form 边是否真的对应现代可识别的词形；拼写变化是否写明；历史借入是否被误写成现代拼接。
2. 释义与例句：错误词性、错误义项、误导性简化、不自然或语法错误的英文、中文改变原意。
3. 填空 prompt：答案必须与句子语法一致；如果主语是第三人称单数且没有情态动词/助动词，答案不能强行用动词原形；必要时改写 prompt 或 answer。
4. 构词 parts：拼接必须仍等于单词；part 的 kind/meaning 不能误导；音标没有 ECDICT 依据时不要编造。
5. 词源：不确定就保留原说明或改为更保守表述，不编造来源。
保持原有风格和字段结构；只做必要修正。修改后用项目的校验脚本确认结构有效（若无法运行命令，至少保证 JSON 合法）。

只回复一个 JSON：{"changed": true/false, "notes": "具体修改或需要人工处理的问题"}。
"""


def agent_command(prompt):
    return [CLAUDE, '-p', prompt, '--permission-mode', 'acceptEdits',
            '--allowedTools', 'Read,Write,Edit,Glob,Grep',
            '--output-format', 'json', '--max-turns', '60',
            '--no-session-persistence']


def quota_exhausted(text):
    lowered = text.lower()
    return any(marker in lowered for marker in (
        'usage limit', 'rate limit', 'quota', 'limit reached', 'too many requests',
        '额度', '限流', '达到上限'))


def process(package, state):
    original_hash = digest(package)
    work = WORK / package.name
    backup = RUNTIME / 'backup' / package.name
    WORK.mkdir(parents=True, exist_ok=True)
    backup.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(package, work)
    shutil.copy2(package, backup)
    prompt = PROMPT.replace('__FILE__', str(work))
    log(f'audit start {package.name}')
    try:
        result = subprocess.run(agent_command(prompt), cwd=WORK, text=True,
                                capture_output=True, timeout=1200)
    except subprocess.TimeoutExpired:
        log(f'audit timeout {package.name}')
        state['failed'][str(package)] = 'timeout'
        save_state(state)
        return 'timeout'
    output = result.stdout + result.stderr
    if result.returncode and quota_exhausted(output):
        log('audit quota/rate limit detected; sleeping 1800s')
        return 'quota'
    if result.returncode:
        log(f'audit agent failed {package.name} rc={result.returncode}: {output[-800:]}')
        state['failed'][str(package)] = 'agent_error'
        save_state(state)
        return 'failed'
    ok, detail = validate(work)
    if not ok:
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        shutil.copy2(work, REJECTED / f'{package.name}.{stamp}.json')
        (REJECTED / f'{package.name}.{stamp}.error.txt').write_text(detail)
        shutil.copy2(backup, work)
        log(f'audit validation failed {package.name}; original kept')
        state['failed'][str(package)] = 'invalid_result'
        save_state(state)
        return 'invalid'
    new_hash = digest(work)
    if new_hash != original_hash:
        shutil.copy2(work, package)
        log(f'audit fixed and copied {package.name}')
    else:
        log(f'audit no change {package.name}')
    state['audited'][str(package)] = new_hash
    state['failed'].pop(str(package), None)
    save_state(state)
    return 'ok'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    RUNTIME.mkdir(parents=True, exist_ok=True)
    with LOCK.open('w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit('another root audit worker is already running')
        while True:
            if STOP.exists():
                log('STOP file present; exiting')
                return
            state = load_state()
            pending = []
            for package in packages():
                current = digest(package)
                if state['audited'].get(str(package)) != current:
                    pending.append(package)
            if not pending:
                log('no unaudited packages; sleeping 1800s')
                if args.once:
                    return
                time.sleep(1800)
                continue
            package = pending[0]
            outcome = process(package, state)
            write_json(STATUS, {'updated_at': datetime.now(timezone.utc).isoformat(),
                                'last': package.name, 'outcome': outcome,
                                'audited': len(state['audited']),
                                'pending': len(pending)})
            if outcome == 'quota':
                time.sleep(1800)
                continue
            if outcome in ('failed', 'invalid', 'timeout'):
                # Avoid a tight loop over the same broken package.
                time.sleep(30)
            if args.once:
                return


if __name__ == '__main__':
    main()