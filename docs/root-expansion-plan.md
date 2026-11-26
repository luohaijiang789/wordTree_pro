# 词根词缀板块完整化计划（阶段 5.8）

用户的 2026-11-26 指令：极大完善词根词缀板块，尽可能收集全面，按 able 同等或更丰富的标准建设。port、spect、re、bio 等既有草稿质量低，只能作为候选词单，不能直接发布。

## 范围与目标

范围限定雅思、托福、计算机专业英语中实际有用的拉丁/希腊词根、前缀、后缀和现代构词成分；不声称覆盖英语全部词源。完整清单是项目自建的教学清单，不是官方考纲，也不复制词典正文。

目标分三层，按批次推进，不一次批量批准：

| 层级 | 内容 | 参考规模 | 说明 |
| --- | --- | --- | --- |
| 第一批 | 高频考试词根、前缀、后缀 | 40–60 个词族 | 先覆盖阅读/听力中最常见的形式 |
| 第二批 | 次高频与学科词根 | 80–120 个词族 | 托福学术词汇、计算机术语 |
| 第三批 | 低频、专门、易混形式 | 100+ 个词族 | 按真实词汇覆盖补足 |

每个词族是一个独立课程，沿用 `diagram.tree` 通用横向模板。每课建议 8–20 个词，最多 40 个；树最多 63 条边。超过 30 个词的大家族拆成子课，不做巨树。

## 质量标准

每个词族达到或超过当前 able-family（23 词）的完整度：

- 每个词条有：词性、中文/英文释义、原创双语例句、填空提示、参考答案、rubric、HTTPS 证据。
- 教学说明有：记忆线索、易错/边界说明、音节、音标及记音来源；适用时有 `parts` 构词拆解。
- 音节的拼接必须还原单词；`parts` 的拼接必须还原单词；不能用记忆联想冒充词源。
- 树必须有唯一根、单一父节点、全部可达、每条规则分支通向真实词条；边区分 `grouping`、`modern_form`、`historical`。
- 历史关系和 `origin_note` 必须附 HTTPS 来源（优先 Etymonline）；现代形式关联不得写成历史派生。
- 所有释义、例句、讲解为项目原创；音标/基础释义可参考固定 ECDICT 快照，不整段复制词典。
- 每个发布包有独立 review 回执，绑定包 SHA-256 和精确 group 白名单；不做“整库一次性批准”。

## 数据与发布结构

大包不适合几千个词族。新增内容按词族或小批次分包：

```text
data/editorial/roots/<collection>/<slug>.v<N>.json
data/editorial/roots/<collection>/<slug>.v<N>.review.json
```

- 每个包只包含一个词族或一个小批次，独立校验、独立发布。
- 现有 `learning-v9.json` 保留为历史发布包，不原地改写。
- 发布模型已支持增量：每次发布生成只含该包 groups 的 release；公开查询取每个 slug 的最新版本，旧 release 不删除。
- `scripts/publish_learning.py` 需要支持多个 `--bundle` 或目录遍历；发布前逐个校验 review 回执。
- 目录接口已不再传输完整词树；词族超过约 50 个后给 `/roots` 增加搜索/分页，避免一次渲染全部卡片。
- 不修改数据库结构；继续使用版本化 `learning_groups` / `diagram_documents` / `content_releases`。

## 批次流程

每个批次按以下顺序，完成后再进入下一批：

1. 从总清单选择本批词族，确认拼写、含义边界和考试相关性。
2. 为每个词族选定 8–20 个候选词，优先使用本地 ECDICT 的 IELTS/TOEFL 标签词，逐词核对义项。
3. 写完整课程 JSON：senses、teaching、tree、origin（适用时）。
4. 跑 `python3 scripts/validate_learning.py <bundle>`；修复结构、拼写还原、来源缺失问题。
5. 生成 review 回执；主维护者逐词核对定义、例句、音节、构词边界和词源表述。
6. 发布本批包，刷新 API，检查目录和课程页；运行 API 测试与浏览器回归。
7. 审计改动范围、许可、敏感信息；更新阶段验收与 `docs/checkpoint.md`；本地 Git 提交。

## 总清单字段

先建立 `data/editorial/roots/inventory.json`，每个条目至少包含：

- `id`：稳定标识，如 `spect`、`un-`、`-tion`
- `form` / `type`：`prefix`、`root`、`suffix`、`combining`
- `origin`：拉丁、希腊、古英语、法语等（不确定则标待核）
- `meaning_zh` / `meaning_en`
- `priority`：1/2/3
- `collections`：ielts / toefl / cs
- `planned_slug`
- `candidate_words`
- `source_urls`：清单参考来源
- `status`：`inventory`、`drafted`、`reviewed`、`published`、`blocked`
- `notes`：易混边界、不要硬套的反例

清单是教学规划，不是已审核课程；只有 `published` 状态才代表上线内容。

## 第一批建议入口

第一批优先选择高产出、易解释、考试出现率高的形式；具体词单在恢复后按 ECDICT 覆盖情况确认：

- 前缀：`un-`、`re-`、`pre-`、`pro-`、`inter-`、`trans-`、`sub-`、`super-`、`anti-`、`auto-`、`co-/con-/com-`、`de-`、`dis-`、`in-/im-/il-/ir-`、`en-/em-`、`mis-`、`over-`、`under-`、`multi-`、`mono-`
- 词根：`spect/spec`、`port`、`struct`、`tract`、`form`、`fact/fect`、`duc/duct`、`mit/miss`、`scrib/script`、`pos/pon`、`ven/vent`、`ject`、`pel/puls`、`ten/tain`、`cap/cept`、`fer`、`gen`、`man`、`ped/pod`、`path`、`psych`、`therm`、`chron`、`graph`、`log/-logy`、`meter/metr`、`phon`、`photo`、`bio`、`geo`
- 后缀：`-tion/-sion`、`-ment`、`-ness`、`-ity`、`-ive`、`-ous`、`-al`、`-ic`、`-ize/-ise`、`-ify`、`-able/-ible`、`-er/-or`、`-ist`、`-ism`、`-ology`、`-graphy`、`-less`、`-ful`

已有词族（able、act、re-、bio-、possible）保留并纳入清单；已有旧草稿（port、spect、re-expanded、bio-expanded、act-expanded）只作为候选词单，全部重新写词条、教学说明、树和来源。

## 试点批次

恢复后的第一批内容先重做用户点名的四个低质量草稿：

1. `port`：携带/港口边界、portable 等历史形式
2. `spect/spec`：看/检查，inspect、spectator、perspective 等
3. `re-`：再次、返回、复原，避免把所有 re- 都解释成“再次”
4. `bio-`：生命科学、传记、生物环境三条义域

这四个试点用来验证写作模板、审校流程、分包发布和页面渲染；通过后再扩展到第一批新词根。

## 当前分工与下一步（2026-11-26最新指令）

- 第5.7阶段遗留回归与候选部署已在9731ebb关闭，完整浏览器17项通过，不再把旧额度/回归状态当作当前阻塞。
- 用户自己的Claude Code负责词根词缀课程及总清单数据生产，主维护者不代写新词条、不另开生产任务。
- 第5.8a阶段只完善独立包校验/原子发布、词根目录搜索筛选分页与树内查词定位，见 [stage-05-08a-spec.md](stage-05-08a-spec.md)。接入约定见 [root-package-handoff.md](root-package-handoff.md)。
- 上述完整化范围、质量标准和四个试点计划保留。旧草稿仍不是已审核课程；只有维护者完成审校、绑定精确包哈希并显式发布，才更新上线状态。
- 本阶段不改数据库结构，不做账号或手机专项。架构/界面验收、交接、提交后结束；不因为有新数据文件就自动批准上线。
