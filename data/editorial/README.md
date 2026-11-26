# 原创内容样板与小规模专业补充

`starter-v1.json` 是 3 组、13 个义项的编辑草稿，不是已审核课程。每个义项有明确领域、词性、中英文解释、原创例句、题目与参考判分，以及概念依据。版本从 1 开始，内容变化应递增组版本；导入器拒绝覆盖已有同版本正文。

| 方向 | 样板 | 图示与审核重点 |
| --- | --- | --- |
| 雅思 | reduce / reuse / recycle / waste | 主题对照表；区分行动与废弃物，不推断共同词根 |
| 托福 | evaporation / condensation / precipitation / runoff | 简化过程图；明确真实水循环存在更多路径 |
| 计算机 | client / server / request / response / port | HTTP 角色与消息；port 绑定网络端点义项，不能误配港口图 |

`cs-http-v1.json` 为项目原创的 5 条网络术语补充，扩充原来的 51 条种子至 56 个 CS 原始词形。它作为独立来源快照导入，状态是 imported；并非从官方术语表直接复制，也不宣称覆盖整个计算机学科。完整来源按文件 SHA-256 锁定在 PostgreSQL 和质量报告中，修改文件会产生新快照；旧快照保留。

概念核验于 2026-11-25，说明与例句由项目重新表述，未复制第三方图像或长篇原文：

- [EPA：What You Can Do](https://www.epa.gov/recycle/what-you-can-do)：减少、再用、回收的语境。
- [NOAA：The water cycle](https://www.noaa.gov/education/resource-collections/freshwater/water-cycle)：水循环过程与简化模型的局限。
- [MDN：Overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview)：请求、响应及通信角色。
- [MDN：Port](https://developer.mozilla.org/en-US/docs/Glossary/Port)：通信端点与端口数字。

这些链接是概念依据，不是外部机构对课程的教学背书。原创文本/图示标记为 `LicenseRef-WordTree-Original`，表示项目自有内容、尚未授予外部分发许可；不把上游 MIT 数据许可套用于其他素材。词条补充不增加原站素材或付费内容。

审阅板由 `.venv/bin/python scripts/render_editorial.py` 生成到 [本地 HTML](../../output/phase-03/editorial-preview.html)。它可以离线查看对照表、流程图、例句和折叠答案，不部署到公开网站；正文、渲染器和 HTML 的来源收据一并保存。

仍需专业/教学审核：释义边界、英文表达和难度、题目是否存在其他合理答案、语境与词库目标是否吻合、图中简化是否误导。当前没有捏造审核人或批准时间。后续正式审核/发布流程在第 9 步实现；本阶段只完成可审核模型与样板。

## 内容优先首版

learning-v1.json 是第 4 步首版的 11 组 / 89 条跨主题词条的教学源稿，88 个不同拼写。对应 review 收据固定 SHA-256 和组版本白名单，经 AI 辅助项目来源核对后显式发布；不称为独立专家审定。三类模块、词源/联想/音节边界与发音限制见 [方案](../../docs/learning-content.md)。旧 starter 与 phase-03 审阅板保留为历史草稿，不覆盖。

发布入口 scripts/publish_learning.py；重复发布同一清单幂等，正文变化递增版本并重新核对。原始大词库不会因此整体批准。

learning-v2.json 为第 5.1 子阶段的完整发布清单，仍 11 组 / 89 条。四组词根词缀图递增版本，act 加入 11 条带类型的现代构词关联，其余三组增加严格覆盖全部词条的记忆分区；未改旧正文。第 5.1 时默认 CLI 指向此版；当前默认版本以发布脚本为准，历史版可显式指定 --bundle/--review/--output 验证幂等，不覆盖历史报告。

kitchen-draft-v1.json 为第 5.2a 的独立未发布审阅手稿，10 个词条；不是生产 bundle，没有 review 发布收据。cupboard/drawer 原记音与词典校对分开保留。厨房 renderer、题目与版本化发布需在第 5.2b 补齐，不能把草稿直接发布。见 [验收](../../docs/stage-05-02a-audit.md)。

learning-v3.json 是第 5.2b 的历史完整教学清单：12 组 / 99 条，新增 kitchen-map v1，其他组版本不变。10 个厨房词按 Cambridge 英式参考核对发音并提供逐词说明，练习只做自我回想。旧 kitchen-draft-v1 仍保留其 manuscript_only 状态；转换后的课程通过独立 review 收据显式发布，不是直接批准草稿。

learning-v4.json 是第 5.3 的历史完整清单：13 组 / 111 条跨主题词条、108 个不同拼写。新增 airport-map v1 的 12 个场景物体、原创例句和回想题；机场 counter/sign 采用独立情境义项，不冒充两个新词形。音标和特定义项逐词保留词典依据，其他组正文/版本不变。对应 review 固定源稿哈希与精确发布范围。机场源图与坐标在 design/step-06，实际页面截图另存 output/phase-05-03；Claude Code 隔离协作日志不进入 Git。

content-batch-draft-v1.json 是第 5.4a 的 3 组 / 24 条初审手稿（port-、spect-/spec-、C/C++ 构建），manuscript_only/draft/published=false；不是 publish_learning.py 接受的正式 bundle。主维护者初审与部分来源核对不等于全条目通过；source_candidates 保持未核验标记，origin_review_status 明确短说明范围。Mermaid 源码在 design/step-07，脚本 scripts/render_content_batch.py 生成 output/phase-05-04a/review.html。用仅本机 HTTP 在项目根目录提供模块后可查看，依赖现有 node_modules 的锁定 Mermaid，不使用 CDN；没有调用生产发布。

learning-v5.json 是第 5.5 的已取代中间清单：13 主题 / 132 条、129 个不同拼写，able-suffix v3 为 29 词，其他主题正文/版本不变。四类关系与来源边界经项目核对后另建发布收据；用户 20 词顺序保留，新增 able 后接原有八词。原始 Claude 生成稿隔离保存，主维护者修正了单义选择、记法和词源混用，未直接批准模型原稿。

learning-v6/v7 根据用户纠正拆课；第5.5时为 learning-v7：15 主题/132 条、129 个不同拼写，-able 后缀 16、able/habil- 能力族 8、possible 族 5，各自独立。v5 混合课与 v6 初次拆分保留不可覆盖的发布记录，当前两词族明确为 word_family，后缀为 affix。中间版本报告在 output/phase-05-05/superseded-v*-publication.json；没有把中间截图当作最终版。

当前 learning-v8：15主题/131条、128个不同拼写，仅 able-family 更新至 v4，7词6规则，无 clusters。rehabilitate 退出主树、历史正文保留；disable/disabled 功能状态为独立义项。其他14主题原样保留。新增 root_word/explanation 为JSON的可选字段，不迁移数据库结构。v3修订标识已被早期过渡版使用，本次不复用，发布至 v4。当前验收与源码/截图收据在 output/phase-05-06。
