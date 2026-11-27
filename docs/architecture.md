# WordTree Pro 实现架构

2026-11-27 最新用户授权：`/concepts` 改为日常场景对话，扩大原三方向范围。首批 12 场景采用独立审核静态课包与共享练习模板；原七课保留于学术与技术次级入口。范围、学习路径、数据发布及自评边界以 [日常对话约定](daily-dialogue-handoff.md) 为准。旧账号、词库优先顺序和范围冲突处由此覆盖。

2026-11-25 内容优先修订：用户要求先做好内容，账号最后且可不实现。当前入口为学习首页、看图学英语、词根词缀、概念与流程，词表查询为辅助。已实现范围与边界见 [学习内容方案](learning-content.md)；本文其余账号/同步/排程描述属于远期方案，历史五导航与设计稿不代表当前界面。

状态：第 5.2b 厨房教学内容已接入发布；学习 API 只读、无需账号。历史第 3 步模型及原始导入保留。当前运维入口为 HTTP 80。

产品行为以 [正式产品规范](product-spec.md)、[功能矩阵](feature-matrix.md) 与 [关键决策](design-decisions.md) 为准；技术依据见 [调研记录](research.md)。后续依照分次执行计划逐步开发。

补充基线：[原站逐项考察](site-audit.md) 已覆盖可公开访问的核心学习交互。原站已有图像节点、完整/简约详情、两类练习及精读/漫画阅读，架构应支持这些能力。登录后的 ielts0 今日任务和完整地图仍待核验，不能据此推断原站排程实现。

## 1. 目标与主要决策

目标是把用户带进“理解关联、主动回想、在语境中使用、按需复习”的学习循环。仅支持雅思、托福、计算机专业英语。学习页面只使用已审核内容；原始词库作为可检索底座与编辑素材。

采用**同一仓库内的模块化应用**：Next.js 前端、FastAPI 业务后端、共用后端领域模块的后台 worker、PostgreSQL。媒体走存储适配层。前端不实现另一套排程或学习规则，后台任务不暴露成独立业务微服务。

| 层 | 选型 | 在本项目中的职责 |
| --- | --- | --- |
| Web | Next.js App Router + React + TypeScript | 公开介绍/词条页、登录后学习界面、编辑界面 |
| UI | Tailwind CSS + shadcn/ui + 项目设计 tokens | 可复用基础组件、焦点/弹层/表单行为、统一视觉 |
| 教学画布 | Mermaid 12.3.0 + SVG/HTML | 词族与过程关系图、原创场景定位；React Flow 暂不引入 |
| 数据请求 | TanStack Query | 请求缓存、加载状态、失效刷新；用户数据随账号隔离 |
| 局部交互 | React state；复杂画布再引入 Zustand | 当前选中节点、展开状态；不复制数据库事实 |
| API | FastAPI + Pydantic | 登录、词库、课程、会话、复习、内容审核 |
| 数据访问 | SQLAlchemy + Alembic + PostgreSQL | 事务、迁移、关系查询、用户状态与事件 |
| 排程 | py-fsrs，包在项目 SchedulerAdapter 内 | 基于作答历史安排后续复习，服务端唯一权威 |
| 后台任务 | Python worker + PostgreSQL 作业表 | 导入、教学草稿、图片/语音加工、审核前校验 |
| 媒体 | 开发用本地目录；上线用 S3 兼容对象存储 | 图片、音频、原始资产、导出文件与缓存派生版本 |
| 验证 | pytest + Playwright + TypeScript 类型检查 | 排程/事务/数据边界、实际浏览器学习流程 |

包的精确版本在建工程时根据兼容性确定并写入锁文件，更新需通过回归检查。SQLite 仅用于当前离线导入与数据检查，正式多用户产品直接使用 PostgreSQL，避免上线后再迁移学习事件与并发状态。

## 2. 总体关系

```mermaid
flowchart TB
  U[桌面和手机浏览器] --> R[同源反向代理]
  R --> W[Next.js Web]
  R --> A[FastAPI /api/v1]
  W --> V[UI 组件和教学图示渲染器]
  A --> C[词库与课程模块]
  A --> L[学习会话与复习模块]
  A --> E[内容审核与发布模块]
  A --> I[身份与访问模块]
  L --> F[SchedulerAdapter / FSRS]
  C --> DB[(PostgreSQL)]
  L --> DB
  E --> DB
  I --> DB
  J[后台 worker] --> DB
  J --> P[内容加工适配器]
  P --> M[图片 / 语音 / 文本服务]
  J --> O[(媒体存储)]
  A --> O
  S[固定版本的开源词表] --> J
```

学习请求从数据库读取已发布内容，不等待外部模型生成。外部服务故障时，已有课程、复习与收藏继续运行。图片失败保留文字解释；音频不可用不阻塞答题。生成预算与用户在线学习负载分开。

## 3. 产品页面与前端模块

正式首访：选择学习方向、目标、每天可用时间 → 推荐少量起步内容 → 完成第一次学习。老用户默认进入“今日学习”，先呈现下一步任务与到期复习；词汇地图作为探索入口。当前原型默认探索页只是教学交互草稿。

| 页面 | 功能边界 | 核心模块 |
| --- | --- | --- |
| `/today` | 今日任务、继续学习、到期复习、预计负担 | DailyPlan、ResumeSession |
| `/library` | 三类词库与主题、搜索、已审核状态 | CollectionBrowser、SearchResults |
| `/explore/[groupId]` | 关联地图、词条详情、图表/图片 | RelationGraph、WordDetail、AssetRenderer |
| `/learn/[sessionId]` | 依次理解、回想、应用、提交答案 | LearningSession、ExerciseRenderer |
| `/practice/{sessionId}` | 回想、配对、语境练习与逐次反馈 | ExerciseRenderer、AttemptFeedback |
| `/review`、`/review/{sessionId}` | 到期概览和独立回想会话 | ReviewQueue、RatingControls |
| `/notebook` | 收藏、笔记、筛选、继续学习 | Notebook、SenseLink |
| `/notebook?tab=focus` | 手动重点标注，与自动推导的薄弱项分开 | FocusList、SenseLink |
| `/read/[collectionId]` | 导图精读/图像拆解阅读、翻页、选词、位置恢复 | ReadingView、ReadingPreference |
| `/workbench` | 记录/日历、计划与偏好，手机“我的”入口 | ProgressSummary、Preferences |
| `/admin/content` | 编辑义项、关系、素材、练习，预览审核发布 | ContentEditor、RevisionDiff |

学习屏幕保留一个主要任务，逐步揭示答案。桌面可同时展示图与词条，手机先图后详情抽屉，并始终提供列表。地图按当前主题和邻接关系加载，默认最多约 40 个节点，复杂内容分层展开，不一次渲染全词库。

画布组件不掌握业务规则，只接受后端返回的节点/边。颜色按关系类型编码，配文字图例。字号、触控区、焦点、读屏和减少动态效果纳入组件规范；学习正文默认至少 16px，说明文字至少 14px。所有题型提供无拖拽的替代操作。

补充三个共享渲染层：`GroupRenderer` 按词族、词缀、复合、对照、主题选布局；`WordDetailRenderer` 按屏幕和偏好呈现完整/简约/只朗读行为；`ReadingRenderer` 提供精读多列和图像拆解阅读。它们共用同一批已审核义项、媒体和例句，不建立三套互相漂移的词库。连连看与选词填空纳入 `ExerciseRenderer` 的基线题型，结果保留实际错误而不只保存最终完成。

## 4. 内容模型与用户模型分开

**拼写、义项、词库归属、图示、练习、记忆状态分别建模**。例如 `thread` 的“线程”和“线”不能共用教学图；雅思与托福中相同义项共用内容和学习状态，课程可有不同重点。

| 实体 | 主要字段/关系 | 关键约束 |
| --- | --- | --- |
| SourceSnapshot | repository、revision、license、checksum | 保留来源；不可悄悄替换快照 |
| ImportRecord | snapshot_id、raw_payload、normalized_key | 原始内容可追溯，不直接当审核义项 |
| Lexeme | id、lemma、normalized_key、language | 标准化词形唯一，原始拼写可保留为变体 |
| Sense | lexeme_id、pos、domain、definition、version | 多义独立；编辑发布后生成新版本 |
| CollectionMembership | collection_id、sense_id、priority、source_id | 学习状态不挂在此表，换词库不丢状态 |
| LearningGroup / GroupMember | type、learning_goal、sense_id、order | 词族、主题、过程等类型明确 |
| Relation | from/to sense 或 concept、type、evidence | 证据、来源、审核状态齐备；无根据不显示 |
| Asset / SenseAsset | kind、storage_key、alt、license、checksum | 图片/音频绑定义项与用途；保留作者/许可 |
| DiagramDocument | schema_version、structured_json、revision | 结构化数据，经受限渲染器呈现 |
| Exercise | sense_id、skill、prompt、answer、rubric、version | 题目和判分依据版本化 |
| ContentRelease | manifest、approved_at、reviewer_id | 发布包含固定内容版本，支持回滚 |
| User / UserSetting | timezone、daily_budget、goal | 时区只影响展示与日期边界 |
| UserCard | user_id、sense_id、skill、scheduler_payload | 按“用户 × 义项 × 能力”唯一 |
| LearningSession / SessionItem | release_id、user_id、order、status | 固定会话内容，刷新后可恢复 |
| ExerciseAttempt | exercise_version、first_answer、hints、attempts | 客观首次结果/提示/重试保留，不以最终完成覆盖 |
| GroupSelfAssessment | user_id、group_id、release_id、assessment | 整组熟悉自评独立保存，不伪造逐卡正确与排程 |
| ReviewEvent | client_event_id、card_id、answer、rating、times | 幂等、不可静默覆写，保留前后排程快照 |
| Bookmark / Note | user_id、sense_id、text | 所有查询都按登录用户限定 |
| FocusMark | user_id、sense_id、reason | 手动关注与自动薄弱项区分，不等同收藏 |
| ReadingPosition | user_id、release_id、mode、group_id、sense_id | 用稳定内容位置恢复，页码由具体布局计算 |
| ContentIssue | sense_id、content_version、category、description、status | 纠错进入审核队列，不直接改动正式内容 |
| Job / EditorialAudit | job_key、state、lease、attempts / actor、diff | 可重试、可追踪；审核记录留存 |

```mermaid
erDiagram
  SOURCE_SNAPSHOT ||--o{ IMPORT_RECORD : contains
  LEXEME ||--o{ SENSE : has
  SENSE ||--o{ COLLECTION_MEMBERSHIP : belongs
  COLLECTION ||--o{ COLLECTION_MEMBERSHIP : includes
  SENSE ||--o{ SENSE_ASSET : illustrates
  ASSET ||--o{ SENSE_ASSET : used_by
  SENSE ||--o{ EXERCISE : practises
  USER ||--o{ USER_CARD : owns
  SENSE ||--o{ USER_CARD : studied_as
  USER_CARD ||--o{ REVIEW_EVENT : records
  USER ||--o{ LEARNING_SESSION : starts
  LEARNING_SESSION ||--o{ SESSION_ITEM : orders
```

`skill` 最初区分词义回想、拼写、听辨、语境理解。每个义项先启用适合的少量练习，不无条件生成四张卡；同义项的兄弟卡错开，减少刚看过答案造成的虚假记住。收藏、浏览和播放音频不更新排程。

统一偏好字段包括 `accent`、`auto_pronounce`、`translation_visibility`、`detail_mode`、`reading_mode`、`show_mnemonics`、`show_examples` 和阅读背景。服务端保存账号偏好，访客偏好本地保存。统计按内容发布版本聚合，明确“词形数、义项数、组数、卡片数、页数”含义。

## 5. 复习调度与一致性

FSRS 通过适配器接入，保留算法版本、参数版本和学习卡序列化状态。前端只提交回答/用户评级，不提交下一次到期时间。冷启动使用库的标准参数，后续有足够用户历史再研究参数优化。目标保持率是调度策略参数，不是对该用户的成绩保证。

评级使用四级：没想起、困难、想起、轻松。拼写等客观题保留实际答案与规则化结果；错误不能被自动当作成功。复杂句子题第一版使用参考答案/自评，自动语义判分后续单独验证，不能任意改写调度结果。

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant A as FastAPI
  participant D as PostgreSQL
  participant F as SchedulerAdapter
  B->>A: 作答 + client_event_id + expected_version
  A->>D: 开启事务，核验用户与会话
  A->>D: 检查幂等事件，锁定用户卡
  A->>D: 再次核对事件和卡版本
  A->>F: 卡状态 + 评级 + 服务端 UTC 时间
  F-->>A: 新状态与 due_at
  A->>D: 写事件、更新卡和会话进度
  D-->>A: 原子提交
  A-->>B: 返回事件结果、新卡版本与下一步
```

`(user_id, client_event_id)` 唯一；同一事件重试直接返回原结果，相同 ID 携带不同答案拒绝。两个标签页同时提交同一卡时，通过行锁和 expected_version 阻止双重推进，冲突返回刷新指引。排程、事件与进度在同一事务里提交，避免“页面显示完成但记录丢失”。

所有排程使用服务端 UTC 时间，用户时区仅计算“今天”。客户端耗时与时间戳作为辅助信息，不直接信任其时钟用于排程。第一版依赖在线作答，短暂请求失败用同一事件 ID 重试；完整离线作答、多设备冲突回放作为后续独立功能，不能只靠 localStorage 宣称已支持离线同步。

内容改版时，纯文字纠错保留卡身份；义项拆分或答案实质变化需显式迁移/重新确认，并保留历史版本。已开始的会话固定内容版本，避免中途改变答案。

访客试学单独通过 `GuestProgressStore` 保存可恢复记录；访客的自评/练习不能先伪装为云端保存成功。登录迁移采用有来源标记的幂等导入，核验内容版本；不能把客户端传来的“全部掌握”直接写入正式记忆状态。整组自评是独立事件，不等同于每张卡都通过主动回想。

## 6. 图片、图示与内容生产

内容状态机：`imported → draft → in_review → approved → published`，退回修改保留原因；模型输出不能直接转为 published。

```mermaid
flowchart LR
  A[CSV 与来源快照] --> B[导入检查]
  B --> C[词形和义项整理]
  C --> D[教学目标和关系草稿]
  D --> E{内容类型}
  E --> F[照片检索/插图生成]
  E --> G[结构化图表/流程图]
  E --> H[例句/搭配/练习]
  F --> I[来源与语义审核]
  G --> I
  H --> I
  I --> J[版本化发布]
```

采用 `AssetRenderer(kind)` 和 `ExerciseRenderer(type)` 注册表，让内容形式可扩展。图示 JSON 使用白名单节点/边/标签，不接收模型生成的脚本。文本与 Markdown 清洗；上传 SVG 先清洗/转码，不直接执行来源不明的 HTML。图片按需加载缩略图，大图点击后读取，地图节点不同时载入大量照片。

一个具象义项按需关联实物图，一个抽象义项可关联流程图/类比；图像是可选解释方式。用户可关闭图片提示后再回忆。照片、AI 插画、结构图分开标识，保存来源、作者、许可、哈希和替代文字；实物照片不能由插画冒充。

后台 job 用确定性 key：`sense_id + sense_version + template_version + asset_kind`。同任务去重，超时后释放租约，有限次数重试，持续失败进入人工处理；限制单日任务数与预算。首版 PostgreSQL 作业表足够，验证负载后才考虑引入 Redis/Celery。

## 7. API 契约草案

后端生成 OpenAPI，前端由此生成类型，运行时校验关键载荷。用户信息来自服务端登录会话；服务端不信任请求体里的 user_id。

| 方法与接口 | 输入/输出重点 |
| --- | --- |
| `GET /api/v1/collections` | 三类词库、已审核内容覆盖范围 |
| `GET /api/v1/senses?q=&collection=&cursor=` | 有界分页；区分词形、义项与导入来源 |
| `GET /api/v1/groups/{id}/graph` | 有界图节点/边、关系类型与版本 |
| `GET /api/v1/senses/{id}` | 当前已发布义项、素材和练习入口 |
| `GET /api/v1/plan/today` | 到期任务、时间预算、新内容建议 |
| `POST /api/v1/sessions` | 课程/主题与预算；返回固定会话与版本 |
| `GET /api/v1/sessions/{id}` | 用户会话恢复、当前位置 |
| `POST /api/v1/sessions/{id}/answers` | 事件 ID、题目版本、卡版本、答案/评级 |
| `GET /api/v1/reviews?cursor=` | 按服务端调度的到期卡片 |
| `PUT/DELETE /api/v1/bookmarks/{senseId}` | 幂等收藏与取消收藏 |
| `POST /api/v1/admin/content/{id}/submit` | 编辑权限、乐观锁、提交审阅 |
| `POST /api/v1/admin/releases` | 审核角色发布固定 manifest，事务/幂等 |

错误载荷包含稳定错误码、用户可读信息、request_id；区分无权限、内容不存在、版本冲突、暂时失败。不得把学习答案写到普通访问日志。词条搜索先用标准化精确/前缀匹配，再以 PostgreSQL `pg_trgm` 补英文拼写模糊匹配；中文搜索先做经过测量的包含匹配，不宣称已经具备分词语义检索。

## 8. 身份、部署与运维

生产登录首选标准 OIDC，FastAPI 验证身份并建立服务端 session；浏览器使用同源、HttpOnly、Secure cookie，会话操作保护 CSRF。角色分 learner/editor/reviewer，编辑接口与普通学习接口共用权限中间件。生产环境不保留跳过身份检查的开发入口。

本服务器实际采用 systemd 管理 Next standalone 与 FastAPI，PostgreSQL 原生运行，Web 监听 0.0.0.0:3000，用户测试入口已追加为现有 Apache 的独立 HTTP 80 vhost。约 1.6GB 内存且 80/443 已有其他服务，因此暂不引入 Docker 与新反向代理；保留现有端口。Docker Compose 留作未来便携部署方案，不维护两套未验收运行方式。API、数据库及将来的 worker 不直接暴露公网；媒体存储后续接适配层。首轮没有 Kubernetes、独立搜索集群或图数据库。

数据库定时备份、对象存储版本/备份、部署前迁移检查、基础健康检查、结构化错误日志与 job 失败列表。从第一轮上线起做一次恢复演练。导入 CSV 不通过公开 Web 根目录暴露；公开内容与用户私有状态缓存分开，登出清除用户缓存。密钥只在服务端环境中使用。

```text
apps/
  web/                     Next.js，学习界面与内容编辑入口
services/
  api/
    app/modules/
      identity/
      catalog/
      content/
      learning/
      scheduling/
      media/
    migrations/
  worker/                  任务入口，复用后端领域模块
packages/
  ui/                      tokens、基础组件、教学渲染器
  api-client/              从 OpenAPI 生成，不手写重复类型
data/
  raw/                     本地快照，忽略 Git
  processed/               本地构建产物，忽略 Git
  licenses/                许可留档
scripts/                   导入、质量检查、迁移辅助
infra/                     当前 systemd 模板，后续部署适配
docs/                      设计、ADR、调研、验收
```

这是完整目标目录。当前原型已归档至 `prototypes/early/`；UI 与生成 API 类型先内聚在 apps/web，API 基础模块在 app/health、app/catalog。有实际共享消费者时再抽 packages/ui、api-client，不提前制造空包或 worker。下表是宏观路线，实际单次范围以 execution-plan 的十步计划为准。

## 9. 分阶段开发与验收

| 阶段 | 可用交付 | 必须满足的验收 |
| --- | --- | --- |
| A 设计与架构 | 当前方案、数据底座、交互草稿 | 明确已实现/待实现，数据来源和许可可追溯 |
| B 工程骨架 | Web/API/DB、迁移、登录、三类词库检索 | 从空数据库可重建，用户边界有效，词库可分页 |
| C 内容样板 | 每方向 30–50 个审核义项、图/表/例句、编辑发布 | 正确义项，无伪词根；素材有来源；小屏可用 |
| D 学习闭环 | 会话、回想/拼写/语境题、FSRS、收藏、恢复 | 刷新不丢进度、重复提交不重复排程、UTC 边界正确 |
| E 使用验证 | 内容扩充、可读性和性能、学习效果评估 | 真机完成流程；薄弱项可解释；无无依据效率宣传 |

优先测试高风险逻辑：相同义项跨词库共享卡状态、不同义项隔离、重复事件、并发版本冲突、调度失败回滚、内容升级、时区日期边界、权限与用户缓存隔离。浏览器验收覆盖首次学习、复习、刷新恢复、图片失败、键盘操作与手机尺寸。

性能先设验收目标并记录测试环境，不冒称已达标：正常网络和代表设备下核心页面 LCP 目标 2.5 秒以内；单组地图交互反馈目标 100ms 内；常规本地服务查询 p95 目标 300ms 内，外部内容生成不纳入在线接口。上线前用实际部署与内容量测量并修订。

效率评估看等时长下的延迟回忆与语境正确率，另记录复习负担、放弃率、易混词错误。图像版与文字版用相近难度内容、交叉分组和统一测验比较，避免把刚看过的词或自选用户差异当成效果。

## 10. 当前实现与生产接口（第5.8a）

用户最新分工是Claude Code生产课程包，维护者优化通用架构与界面。账号仍为可选远期需求。词根使用`diagram.tree={root_id,nodes,edges}`：root/rule/word节点与有解释的边，单根、单父、可达；单词节点引用义项，不在节点里重复教学正文。able与-able同属able大树的两个分支、一个目录入口。全页图卡只显示英文及词性/中文两行，音标、音节、来源与规则解释在详情中呈现。横向树统一由Mermaid渲染，不为新增词根写组件。

数据库维持版本化义项、课程、diagram JSON与发布关系，不新建逐词根表。新增课程只需一个独立JSON包及绑定SHA256的审核回执；先整批结构/来源范围校验，再在同一事务内发布。存储许可、来源、语义和审核与渲染分离；dry-run不读取数据库凭证，不等于内容审核。完整字段契约与生产边界见[root-package-handoff.md](root-package-handoff.md)。

词根目录使用`GET /api/v1/learning/directory`：数据库按最新版本和别名消重，按方向/词根/词条中文检索，先分页后提取摘要。默认每页12项，不向目录发送完整树。URL保留查询条件，失效页码归到末页。进入课程后才读取单课全图，打开全页时只挂载一个图实例；图内检索沿同一节点/边结构聚焦并展示路径。原始导入词表与审核课程保持分开，展开后才查询，导入后维护批次指针统计。

IELTS/TOEFL/CS原始导入数据不是审核课程，不重下载、不冒充完整专业词库。本轮没有生产新课程；用户协作者的独立数据需按上述接入流程审核。当前部署、实际测试、未验证项以[checkpoint.md](checkpoint.md)与第5.8a验收为准，历史主题数量不代表现场动态目录。


## 11. 第四模块与数据化插图（2026-11-27）

语境应用使用/practice及/practice/<collection>/<slug>全页路由。填空与参考表达从已发布义项版本读取；40道原创辨析题使用版本化审校JSON，绑定来源包哈希及课程版本，版本变化后不继续套用旧题。短句为自主对照，不自动判定对错。当前题/草稿、首次结果、提示与参考、重试分别存入浏览器；跨标签更新时冻结旧写入，存储失败不伪装保存。无账号、云端成绩或复习排程。

插图课程沿用既有版本化表与diagram JSON，diagram.image保存本地WebP路径、实际宽高、SHA256、alt及AI插图类型；节点仍只引用义项并给出百分比位置。目录摘要带轻量图片元数据，新增场景不增加逐场景组件或表。图片原始比例与标签共用缩放容器；加载失败保留文字词条。发布前检查实际文件及哈希，插图提示词/导出/来源哈希独立留档。具体协议见picture-package-handoff.md。
