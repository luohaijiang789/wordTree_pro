# 词根词缀数据生产区

本目录是用户授权的 Claude Code 数据生产区。课程包与总清单是候选数据，不等于已审核课程；正式 review 回执和发布由项目维护者完成（约定见 [root-package-handoff.md](../../../docs/root-package-handoff.md)）。

## 总清单

- `inventory.json`：280 项，56 前缀、45 后缀、179 词根（拉丁/希腊），含核心义、来源、候选词、优先级与状态。
- `inventory.md`：同一清单的可读版。
- 状态：5 个已发布课程（able、act、re-、bio-、possible），137 个候选包（含 port、spect、re- v6、bio- v6 和后台 worker 生成的前缀/后缀/词根），138 项仍在清单阶段。候选包结构通过不等于审核通过。
- `wordtree-root-worker` 会按字母顺序继续处理剩余清单；生成包只进入候选区，review 与发布仍由维护者完成。
- 清单是教学规划，不是官方考纲；词根归属、义项和历史来源必须逐族核对后才会变成课程。

## 候选包

| 包 | 词数 | 树 | 状态 |
| --- | --- | --- | --- |
| `ielts/port-family.v1.json` | 14 | 19 节点 / 18 边 | 已结构校验；因在阅读 5.8a 分工前已发布，release 不可变，见相邻 review 的 `producer_note` |
| `ielts/spect-family.v1.json` | 21 | 28 节点 / 27 边 | 已结构校验；待维护者审核 |
| `ielts/re-prefix.v6.json` | 20 | 26 节点 / 25 边 | 已结构校验；当前线上仍为 v5，待维护者审核 v6 |
| `toefl/bio-family.v6.json` | 20 | 25 节点 / 24 边 | 已结构校验；当前线上仍为 v5，待维护者审核 v6 |
| `ielts/struct-family.v1.json` | 6 | 9 节点 / 8 边 | 已结构校验；待维护者审核 |
| `ielts/tract-family.v1.json` | 6 | 9 节点 / 8 边 | 已结构校验；待维护者审核 |
| `ielts/duc-family.v1.json` | 6 | 9 节点 / 8 边 | 已结构校验；待维护者审核 |
| `ielts/mit-family.v1.json` | 6 | 9 节点 / 8 边 | 已结构校验；待维护者审核 |
| `ielts/scrib-family.v1.json` | 6 | 9 节点 / 8 边 | 已结构校验；待维护者审核 |

旧草稿 `.runtime/claude-content-jobs/{port-root,spect-root,re-expanded,bio-expanded}` 只作为候选词单；本目录中的课程包已按 able 标准重写，不复用旧正文。

## 校验

```sh
.venv/bin/python scripts/validate_learning.py data/editorial/roots/ielts/spect-family.v1.json
.venv/bin/python scripts/publish_learning.py --directory data/editorial/roots --dry-run
```

目录模式的 dry-run 需要每个构建包有相邻 review；数据生产者不自建正式 review，维护者审核后再补。port 的 review 是生产者在分工变更前留下的记录，已明确标注为待维护者复核。

## 来源与边界

- 音标与基础词义参考本机固定 ECDICT MIT 快照，不重新下载。
- 词源核对以可访问的 Wiktionary 英文词源段为主；Etymonline 从本机返回 HTTP 403，未作为已验证来源引用。
- 释义、例句、记忆线索、易错说明和树边解释为项目原创；不整段复制词典。
- port 的港口义、portal、opportunity 不并入 portare 词族；suspect/suspicion、receive/recommend/restore 等历史词干变化在边或 caution 中单独说明。