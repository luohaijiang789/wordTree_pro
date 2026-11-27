"""Sharded background root/affix content worker.

Each instance owns a hash shard of the inventory and an isolated git worktree.
It asks a fresh headless Claude Code session to draft one family at a time,
validates the package, and only then copies it into the main worktree. Multiple
instances can run concurrently; they never share a model context. No publishing,
no review receipts, no database access.
"""
from __future__ import annotations

import argparse
import csv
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
RUNTIME = ROOT / '.runtime/root-worker'
REJECTED = RUNTIME / 'rejected'
LOG = RUNTIME / 'worker.log'
INVENTORY = ROOT / 'data/editorial/roots/inventory.json'
INVENTORY_LOCK = RUNTIME / 'inventory.lock'
STOP = RUNTIME / 'STOP'
ECDICT = ROOT / 'data/raw/ecdict.csv'
VALIDATE = ROOT / 'scripts/validate_learning.py'
VENV = ROOT / '.venv/bin/python'
CLAUDE = shutil.which('claude') or '/home/admin/.npm-global/bin/claude'
BATCH = 3


def log(message, shard=None):
    stamp = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    prefix = f'[s{shard}] ' if shard is not None else ''
    line = f'{stamp} {prefix}{message}'
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open('a') as stream:
        stream.write(line + '\n')


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def context(shard, shards):
    suffix = '' if shards == 1 else f'-{shard}'
    return {
        'shard': shard,
        'shards': shards,
        'worktree': RUNTIME / f'worktree{suffix}',
        'lock': RUNTIME / f'worker{suffix}.lock',
        'state': RUNTIME / f'state{suffix}.json',
        'status': RUNTIME / f'status{suffix}.json',
    }


def ensure_worktree(ctx):
    RUNTIME.mkdir(parents=True, exist_ok=True)
    REJECTED.mkdir(parents=True, exist_ok=True)
    worktree = ctx['worktree']
    if worktree.exists() and (worktree / '.git').exists():
        return
    result = subprocess.run(['git', 'worktree', 'add', '--detach', str(worktree), 'HEAD'],
                            cwd=ROOT, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError('Could not create isolated worker worktree')
    log('created isolated worker worktree', ctx['shard'])


def load_inventory():
    return json.loads(INVENTORY.read_text())


def load_state(ctx):
    if ctx['state'].exists():
        return json.loads(ctx['state'].read_text())
    return {'attempts': {}, 'completed': [], 'failed': []}


def save_state(ctx, state):
    write_json(ctx['state'], state)


def mark_draft(slug, path):
    with INVENTORY_LOCK.open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        inventory = load_inventory()
        for entry in inventory['entries']:
            if entry['planned_slug'] == slug:
                entry['status'] = 'draft'
                entry['notes'] = (f'候选包 {path} 已结构校验；'
                                  '维护者审核发布前不算已审核课程。')
                break
        write_json(INVENTORY, inventory)


def existing_slugs(ctx):
    slugs = set()
    for base in (ROOT / 'data/editorial/roots', ctx['worktree'] / 'data/editorial/roots'):
        if base.exists():
            for path in base.rglob('*.v[1-9]*.json'):
                if '.review.' in path.name:
                    continue
                slugs.add(path.name.split('.v')[0])
    return slugs


def shard_of(slug, shards):
    return int(hashlib.sha256(slug.encode()).hexdigest(), 16) % shards


def all_candidate_words(inventory):
    words = set()
    for entry in inventory['entries']:
        words.update(word.lower() for word in entry.get('candidate_words', []))
    return words


def load_ecdict(words):
    found = {}
    with ECDICT.open(newline='', encoding='utf-8') as stream:
        for row in csv.DictReader(stream):
            word = row['word'].strip().lower()
            if word in words and word not in found:
                found[word] = {
                    'word': word,
                    'phonetic': row['phonetic'].strip(),
                    'translation': row['translation'].replace('\n', ' / ').strip(),
                    'pos': row['pos'].strip(),
                    'tag': row['tag'].strip(),
                }
    return found


def select_tasks(ctx, inventory, ecdict, limit):
    state = load_state(ctx)
    existing = existing_slugs(ctx)
    tasks = []
    entries = sorted(
        (entry for entry in inventory['entries']
         if entry.get('status') == 'inventory'
         and shard_of(entry['planned_slug'], ctx['shards']) == ctx['shard']),
        key=lambda entry: (entry.get('planned_slug', ''), entry.get('form', '')),
    )
    for entry in entries:
        slug = entry['planned_slug']
        if slug in existing or slug in state['completed']:
            continue
        if state['attempts'].get(entry['id'], 0) >= 2:
            continue
        words = []
        for word in entry.get('candidate_words', []):
            data = ecdict.get(word.lower())
            if data:
                words.append(data)
        if len(words) < 4:
            continue
        tasks.append({'entry': entry, 'words': words[:24]})
        if len(tasks) >= limit:
            break
    return tasks


PROMPT = """你是 WordTree 项目的词根词缀数据生产者。你只能在这个隔离 worktree 的 data/editorial/roots/ 下写课程 JSON；不要修改代码、数据库、review 文件、inventory，不要发布，不要生成 .review.json。

先读这些文件，严格沿用格式与质量标准：
- docs/root-package-handoff.md
- docs/root-content-template.md
- data/editorial/roots/ielts/port-family.v1.json
- data/editorial/roots/ielts/spect-family.v1.json

本批任务（JSON）：
{task}

要求：
1. 每个任务生成一个 package：data/editorial/roots/ielts/<slug>.v1.json，顶层 schema_version=1、author=WordTree project、license=LicenseRef-WordTree-Original、review_status=draft，groups 只含一个 group。
2. group 使用 collection_id=ielts；root/词根 kind=word_family，前缀/后缀 kind=affix；省略 layout；diagram.kind=branches；diagram.edges=[]；diagram.tree 用 root/rule/word 节点。
3. 每课不设固定词数：以这个词根/词缀为点，凡确属本族、且在雅思/托福/计算机语境有用的词都可以收，通常 10-20 个，稀有形式少一些；不凑数，也不要把本来能收的词人为压到 4-8 个。任务给出的 words 是可靠候选，优先使用；可以补充你确知属于本词根/词缀的词。补词必须有完整 senses/teaching 和 HTTPS evidence，音标不确定就省略并说明。按语义/构词规则用 rule 分支组织，让学习者能由一个核心记住一组词；系统上限 40 词/63 边。每词必须有完整 senses 与 teaching：词性、中英文原创释义、原创双语例句、英文填空 prompt（含 ___）、answer 含原词、rubric、HTTPS evidence、memory、caution、音标（用给出的 ECDICT 记音；没有就省略并说明）、可还原拼写的音节与 parts、origin_note 与 origin_evidence。不得编造历史来源；现代形式箭头用 basis=modern_form，历史关系才用 historical 且必须有 HTTPS evidence。
4. 词根树：唯一根、每个非根一个父节点、节点数-1 条边、全部可达、每个 rule 节点通向至少一个真实单词。规则节点写 title/meaning；单词节点只写 word。
5. teaching.parts 拼接后必须等于单词；syllables 拼接后也必须等于单词。词干发生拼写变化时用 base 说明，不要硬拆。
6. 不要写机器审核回执，不要调用数据库或发布命令。写完只回复一段 JSON：{"files":["..."],"notes":"..."}。

任务数据：
{task_json}
"""


def build_prompt(task):
    task_json = json.dumps(task, ensure_ascii=False, indent=2)
    summary = json.dumps({entry['id']: entry['form'] for entry in [task['entry']]}, ensure_ascii=False)
    return PROMPT.replace('{task}', summary).replace('{task_json}', task_json)


def agent_command(prompt):
    return [CLAUDE, '-p', prompt, '--permission-mode', 'acceptEdits',
            '--allowedTools', 'Read,Write,Edit,Glob,Grep',
            '--output-format', 'json', '--max-turns', '80',
            '--no-session-persistence']


def quota_exhausted(text):
    lowered = text.lower()
    return any(marker in lowered for marker in (
        'usage limit', 'rate limit', 'quota', 'limit reached', 'too many requests',
        '额度', '限流', '达到上限'))


def validate_bundle(path):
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


def process_task(ctx, task, state):
    entry = task['entry']
    slug = entry['planned_slug']
    target_main = ROOT / 'data/editorial/roots/ielts' / f'{slug}.v1.json'
    target_work = ctx['worktree'] / 'data/editorial/roots/ielts' / f'{slug}.v1.json'
    prompt = build_prompt(task)
    log(f'agent start {entry["id"]} -> {slug}', ctx['shard'])
    try:
        result = subprocess.run(agent_command(prompt), cwd=ctx['worktree'], text=True,
                                capture_output=True, timeout=1800)
    except subprocess.TimeoutExpired:
        log(f'agent timeout {entry["id"]}', ctx['shard'])
        state['attempts'][entry['id']] = state['attempts'].get(entry['id'], 0) + 1
        save_state(ctx, state)
        return 'timeout'
    output = result.stdout + result.stderr
    if result.returncode and quota_exhausted(output):
        log('agent quota/rate limit detected; sleeping 1800s', ctx['shard'])
        return 'quota'
    if result.returncode:
        log(f'agent failed {entry["id"]} rc={result.returncode}: {output[-1000:]}', ctx['shard'])
        state['attempts'][entry['id']] = state['attempts'].get(entry['id'], 0) + 1
        save_state(ctx, state)
        return 'failed'
    if not target_work.exists():
        log(f'agent produced no file for {entry["id"]}', ctx['shard'])
        state['attempts'][entry['id']] = state['attempts'].get(entry['id'], 0) + 1
        save_state(ctx, state)
        return 'missing'
    ok, detail = validate_bundle(target_work)
    if not ok:
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        shutil.copy2(target_work, REJECTED / f'{slug}.{stamp}.json')
        (REJECTED / f'{slug}.{stamp}.error.txt').write_text(detail)
        log(f'validation failed {entry["id"]}; rejected copy saved', ctx['shard'])
        state['attempts'][entry['id']] = state['attempts'].get(entry['id'], 0) + 1
        save_state(ctx, state)
        return 'invalid'
    target_main.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(target_work, target_main)
    mark_draft(slug, f'data/editorial/roots/ielts/{slug}.v1.json')
    state['completed'].append(slug)
    state['attempts'][entry['id']] = 0
    save_state(ctx, state)
    log(f'validated and copied {slug}', ctx['shard'])
    return 'ok'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--once', action='store_true')
    parser.add_argument('--limit', type=int, default=BATCH)
    parser.add_argument('--shard', type=int, default=0)
    parser.add_argument('--shards', type=int, default=1)
    args = parser.parse_args()
    if args.shards < 1 or not 0 <= args.shard < args.shards:
        parser.error('invalid shard')
    RUNTIME.mkdir(parents=True, exist_ok=True)
    ctx = context(args.shard, args.shards)
    with ctx['lock'].open('w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit('another worker owns this shard')
        ensure_worktree(ctx)
        ecdict = load_ecdict(all_candidate_words(load_inventory()))
        while True:
            if STOP.exists():
                log('STOP file present; exiting', args.shard)
                return
            inventory = load_inventory()
            tasks = select_tasks(ctx, inventory, ecdict, args.limit)
            if not tasks:
                log('no eligible inventory tasks for this shard; sleeping 3600s', args.shard)
                if args.once:
                    return
                time.sleep(3600)
                continue
            for task in tasks:
                if STOP.exists():
                    return
                state = load_state(ctx)
                outcome = process_task(ctx, task, state)
                write_json(ctx['status'], {
                    'updated_at': datetime.now(timezone.utc).isoformat(),
                    'shard': args.shard, 'last': task['entry']['id'],
                    'outcome': outcome,
                    'inventory_draft': sum(1 for e in load_inventory()['entries']
                                            if e['status'] == 'draft'),
                })
                if outcome == 'quota':
                    time.sleep(1800)
                    break
                time.sleep(15)
            if args.once:
                return


if __name__ == '__main__':
    main()