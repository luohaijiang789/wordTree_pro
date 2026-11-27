"""Run several isolated root content workers concurrently.

Each child is a separate headless Claude Code process with its own git worktree
and hash shard of the inventory, so contexts do not interfere. The parent only
supervises and restarts children; validation and merging stay inside each child.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / '.runtime/root-worker'
LOG = RUNTIME / 'pool.log'
STATUS = RUNTIME / 'pool-status.json'
STOP = RUNTIME / 'STOP'
WORKER = ROOT / 'scripts/root_content_worker.py'


def log(message):
    stamp = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    line = f'{stamp} {message}'
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open('a') as stream:
        stream.write(line + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workers', type=int, default=2)
    args = parser.parse_args()
    if args.workers < 1 or args.workers > 6:
        parser.error('workers must be between 1 and 6')
    RUNTIME.mkdir(parents=True, exist_ok=True)
    stopping = False

    def stop(signum, frame):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    children = {}
    handles = []
    while not stopping:
        if STOP.exists():
            log('STOP file present; stopping pool')
            break
        for index in range(args.workers):
            if index in children and children[index].poll() is None:
                continue
            if index in children:
                log(f'worker {index} exited rc={children[index].returncode}; restarting')
            stream = open(RUNTIME / f'worker-{index}.log', 'a')
            handles.append(stream)
            env = dict(os.environ, PYTHONUNBUFFERED='1')
            child = subprocess.Popen(
                [sys.executable, str(WORKER), '--shard', str(index),
                 '--shards', str(args.workers), '--limit', '3'],
                cwd=ROOT, env=env, stdout=stream, stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            children[index] = child
            log(f'worker {index} started pid={child.pid}')
        write = {'updated_at': datetime.now(timezone.utc).isoformat(),
                 'workers': {str(i): p.pid for i, p in children.items()}}
        STATUS.write_text(json.dumps(write, ensure_ascii=False, indent=2) + '\n')
        time.sleep(5)
    for child in children.values():
        if child.poll() is None:
            try:
                child.terminate()
            except ProcessLookupError:
                pass
    for child in children.values():
        try:
            child.wait(timeout=20)
        except subprocess.TimeoutExpired:
            child.kill()
    for stream in handles:
        stream.close()
    log('pool stopped')


if __name__ == '__main__':
    main()