# 词根词缀后台生产 worker

## 作用

`scripts/root_content_worker.py` 从 `data/editorial/roots/inventory.json` 选择尚未处理的词根/词缀族，在隔离 git worktree 中调用本机 headless Claude Code 生成课程包，校验通过后只把课程 JSON 拷回主工作区的 `data/editorial/roots/`。它不发布、不生成正式 review、不连接数据库、不修改生产代码。

`scripts/root_audit_worker.py` 常驻检查已有课程包：把当前版本复制到隔离目录，让 headless Claude Code 修正高置信度错误，并在有把握时补充真正属于本族的词；校验通过才拷回主工作区，失败保留原文件。审计服务不发布、不生成 review。不设固定词数：以词根/词缀为点自然覆盖，通常 10–20 个，稀有形式少一些，能收多少准确词就收多少；不凑数，系统上限 40 词/63 边。

## 运行方式

`wordtree-root-pool.service` 常驻运行 2 个隔离 worker；每个 worker 有自己的 worktree、hash 分片和独立 headless Claude Code 上下文，互不干扰。旧的单进程 `wordtree-root-worker.service` 已停止并禁用。

```sh
systemctl status wordtree-root-pool wordtree-root-audit
tail -f .runtime/root-worker/pool.log
tail -f .runtime/root-worker/worker-0.log
tail -f .runtime/root-worker/worker-1.log
cat .runtime/root-worker/pool-status.json
```

停止与恢复：

```sh
sudo systemctl stop wordtree-root-pool wordtree-root-audit
# 可选：放停止标记，worker 会在当前任务结束后退出
touch .runtime/root-worker/STOP
sudo systemctl start wordtree-root-pool wordtree-root-audit
rm -f .runtime/root-worker/STOP
```

单次调试一个分片：

```sh
python3 scripts/root_content_worker.py --once --limit 1 --shard 0 --shards 2
```

## 隔离与安全

- 生成工作目录：`.runtime/root-worker/worktree`（独立 git worktree）。
- agent 只能使用 Read/Write/Edit/Glob/Grep，不授予 Bash，不允许发布或改数据库。
- 课程包先写到隔离 worktree；主进程用 `scripts/validate_learning.py` 校验通过后才复制到主工作区。
- 失败包保存到 `.runtime/root-worker/rejected/`，不会进入课程数据。
- 每族独立 JSON，写作约定见 [root-package-handoff.md](root-package-handoff.md)；review 与正式发布仍由维护者完成。

## 额度与节奏

每批最多处理 3 个词族，串行执行，避免低内存服务器上并发。检测到额度/限流错误时休眠 30 分钟重试；没有可处理条目时休眠 1 小时。后台等待不消耗模型 token。当前实际额度以 `claude usage` / `python3 scripts/codex_quota.py status` 和 CLI 返回为准，不把队列成功当成已恢复。

## 已知限制

- 自动生成的是候选稿，结构通过不代表内容审核通过；维护者仍需逐族核对释义、例句、来源、许可和图示。
- 每个候选词必须先在固定 ECDICT 快照中有记录；候选词不足 5 个的清单条目会被跳过，待补词单后再处理。
- 词源证据优先使用可访问的 Wiktionary；Etymonline 从本机返回 403，不作为已核验来源。
- 生成结果不会自动 commit；需要按批次审计、更新交接并本地提交。