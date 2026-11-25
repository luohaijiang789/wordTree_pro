# 第 3 步内容与导入模型

范围：词形、明确义项、内容版本、来源、图示与练习。没有学习账号、评级、学习会话或 FSRS。所有公开学习列表只读取已发布且审核状态符合要求的分组；本阶段 0 个发布组。

## 已落地的关系

```mermaid
erDiagram
  SOURCE_SNAPSHOT ||--o{ IMPORT_RECORD : preserves
  LEXEME ||--o{ IMPORT_RECORD : spelling
  IMPORT_RUN ||--o{ IMPORT_MEMBERSHIP : pins
  IMPORT_RECORD ||--o{ IMPORT_MEMBERSHIP : belongs
  COLLECTION ||--o{ IMPORT_MEMBERSHIP : raw_catalog
  LEXEME ||--o{ SENSE : has
  SENSE ||--o{ SENSE_REVISION : versions
  SENSE ||--o{ COLLECTION_MEMBERSHIP : belongs
  SENSE_REVISION ||--o{ EXAMPLE : illustrates
  SENSE_REVISION ||--o{ EXERCISE : practises
  SENSE_REVISION ||--o{ SENSE_ASSET : binds
  ASSET ||--o{ SENSE_ASSET : used_by
  ASSET ||--o{ DIAGRAM_DOCUMENT : structured
  LEARNING_GROUP ||--o{ GROUP_MEMBER : pins
  SENSE_REVISION ||--o{ GROUP_MEMBER : included
  CONTENT_RELEASE ||--o{ RELEASE_GROUP : pins
  LEARNING_GROUP ||--o{ RELEASE_GROUP : included
```

迁移 `0002_content` 新建 20 张内容表；加原有元数据和 Alembic 版本表，数据库共 22 张表。模型为 SQLAlchemy Core，DDL 已冻结在迁移文件，不在历史迁移中导入会随版本变化的业务模型。

- 词形：`NFKC + strip + casefold` 唯一，UUIDv5 确定性 ID；保留首次导入的显示拼写。不是词干化，不把多词短语拆开。
- 义项：稳定 ID 与版本正文分表，按词形、领域、sense_key 区分身份。跨雅思/托福可共享同一义项；网络 port 与港口义项可以共享词形，但不会共享图示或版本 ID。
- 原始归属和教学归属分表。ImportRecord 原样保存 CSV 逻辑行（序号含表头偏移）、来源快照和派生检索字段，不拆解上游多义释义。教学义项只来自明确编写的样板。
- Example、Exercise、Relation、SenseAsset 和 GroupMember 绑定义项版本；组与题目也有版本。结构图只存受验证的节点/边/表格文档，不接受原始 HTML 或可执行脚本。
- 资产必须有种类、alt、作者、许可、校验；本阶段 3 个原创结构图资产，没有照片或音频。存储键 `editorial://...` 是编辑内容标识，不是假装已经上传的媒体 URL。
- Release manifest 固定组、义项版本、题目和图示 ID，带校验值。发布状态要求审核人引用和批准时间；`reviewer_ref` 暂未绑定用户表，身份授权与完整编辑发布工作流留给后续步骤。

## 离线导入与事务

`scripts/import_catalog.py` 直接读取已经下载的两个固定 CSV 与一份项目 CS 补充。先验证上游快照/许可 SHA-256 和字段，再生成导入计划。没有网络请求、自动改来源锁或重新下载。

ECDICT 同一逻辑行同时有雅思与托福标签时只保存一条 ImportRecord，再建两个归属；不同来源同词形保留独立原始记录。当前 9,159 条来源记录对应 9,155 个导入词形、12,070 条归属。样板另补 1 个未在标签子集中出现的词形，所以数据库 Lexeme 总数为 9,156；它不自动成为原始词表成员。

批次 ID 由解析器版本和快照 manifest 确定。事务级 advisory lock 串行化 CLI 导入，250 条一批写入；主键重复只跳过相同身份，其他唯一约束冲突不静默忽略。事务最后更新单一 catalog_state 指针；失败回滚，用户继续看到此前完整批次。换来源版本保留旧快照与旧批次，不截断表，不覆盖已发布内容。

样板与原始词表在同一事务内提交。重复运行保持数量和 ID；同版本正文变更拒绝导入，必须创建新版本。数据库触发器同时阻止版本正文覆盖、已批准状态回退、已发布 release 及其成员变更；批准后也不能追加组成员。草稿状态不是审批证明，没有 AI 自动批准。

## 公开查询

| API | 数据与边界 |
| --- | --- |
| GET /api/v1/catalog/collections | 从 PostgreSQL 读取三个方向、当前批次固化的真实导入词形数、已发布组数 |
| GET /api/v1/catalog/collections/{id}/entries | 未审核原始词表搜索；q 最多 80 字符，页码 1–10000，page_size 1–50 |
| GET /api/v1/catalog/collections/{id}/groups | 仅 published release + approved group + 无未批准成员义项；本阶段全部空列表 |

英文用标准化字面包含匹配，中文用字面包含匹配，SQL 参数绑定且转义 `%`、`_`；不宣称语义、分词或模糊搜索。先按当前批次选匹配来源，再每个词形保留一个代表结果，专业补充优先，其余按来源优先级和稳定记录 ID。搜索结果不是完整义项列表。分页按显示词形和 ID 排序，避免翻页漂移。

公开 HTTP 没有草稿读取/写入或发布入口；本地审阅 HTML 不放入 Web public/。原始词表字段和来源可查询，题目答案与编辑草稿不从公开组接口返回。未来账号和角色建立后再接审核后台。

## 复现

```sh
.venv/bin/python scripts/backup_database.py
npm run db:upgrade
.venv/bin/python scripts/import_catalog.py
.venv/bin/python scripts/render_editorial.py
npm run api:types
npm run test:api
.venv/bin/python scripts/verify_database.py
```

数据库质量报告见 output/phase-03/data-quality.json；它与旧 `data/catalog.json` 的语义不同，后者仍是早期静态原型的 51 条 CS 种子目录。不要为了让两个数字相同而覆盖旧来源或删掉新增术语。

在线目录数量来自当前 active 批次的事务内质量报告，不对每次页面导航重复全表计数；集成测试另外对照真实归属的去重行数，避免把缓存数字冒充事实。API 启动预热有界连接池，不在请求中导入或改表。编辑样板输入 v1 限定单组每个词形只选一个明确义项；数据库图示已经固定到 revision_id，跨组/跨领域的同词形仍独立，后续编辑器可直接使用明确版本 ID 扩展多义对照。
