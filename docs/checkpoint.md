# 项目交接记录

更新日期：2026-11-25。

## 当前阶段

**第 3 步：数据与内容模型已落地并部署。下一任务仅为第 4 步：账号与记录。** 每阶段继续完成审计、必要验证、交接和本地 Git 提交；用 git log -1 查看实际提交，不把自身哈希写入同一提交。用户要求分次执行，不自动跨阶段。

## 域名维护补记

第 3 步后的部署修复，不启动第 4 步。用户给出的 http://lhj.bbroot.com/ 解析正确，但原命名 vhost 只包含 IP，导致落到 Apache 默认页；现已绑定域名并保留 IP 别名。后续主入口和 E2E_BASE_URL 优先使用 http://lhj.bbroot.com；安装命令为 `.venv/bin/python scripts/install_http_proxy.py --host lhj.bbroot.com --alias 47.254.85.14`，不可重装时遗漏域名。HTTPS 目前未配置，既有 443 服务保留。见 [修复验收](domain-http-fix.md)。

## 用户最新部署要求

用户指定测试走 80 或 443，已使用 **http://47.254.85.14/**（HTTP 80），不要再让用户访问 :3000。Apache 新增独立 wordtree 命名 vhost，代理到 Next :3000，保留原默认站点、127.0.0.1:8080 与既有 443 服务。安装脚本 scripts/install_http_proxy.py --host 47.254.85.14；只 configtest + reload，不替换全局站点。

默认 npm run test:e2e 走 http://127.0.0.1（80）；公网验收设置 E2E_BASE_URL=http://47.254.85.14。Web/API 的 systemd 服务仍为 wordtree-web / wordtree-api，API 8100 和 PostgreSQL 5432 仅监听本机。生产服务 active/enabled；凭证只在权限 600 的忽略文件 .env，Web 不接收数据库密码。详见 [deployment.md](deployment.md)。

## 已完成与真实数量

- 迁移 0002_content 新建 20 张内容表；词形、稳定义项、版本正文、原始/教学归属、来源、素材、图示、例句、关系、分组、题目和发布清单分层。代码使用 SQLAlchemy Core，历史迁移 DDL 已冻结。账号/用户表未建立。
- 离线读取既有 ECDICT、CS CSV，先验证来源/许可 SHA-256，保存原始逻辑行，不把上游多义文本自动拆成已审核义项。原始导入与样板在一个事务提交，active 批次指针只在事务完成后更新；重复运行不增行，失败回滚，不覆盖旧快照。
- 原始词表：雅思 5,040、托福 6,974、CS 56（51 种子 + 5 条项目网络术语补充）；共 9,159 来源记录、9,155 个导入词形、12,070 归属。样板另补 1 个未在标签子集出现的词形，数据库 Lexeme 总数 9,156。
- 样板：3 组 / 13 个义项版本 / 13 例句 / 13 题 / 3 图示资产 / 9 关系 / 1 个草稿 release；**发布课程组为 0**。编辑样板是 draft，不冒充专业人工已审核。
- 网站三方向元数据和数量来自 PostgreSQL，词库详情有英文/中文的字面搜索、分页、来源说明、空结果恢复。UI 明确原始词表未审核，仍无学习进度与账号数据。
- 公开 groups API 只返回发布且批准的组和义项；没有 HTTP 编辑/草稿/发布接口。样板审阅 HTML 为本地工件，不在 apps/web/public，不暴露给普通学习接口。

## 文件与证据

| 内容 | 位置 |
| --- | --- |
| 内容模型与事务规则 | [content-model.md](content-model.md)、services/api/app/content |
| 导入入口 | scripts/import_catalog.py；已有本地 CSV，无网络下载 |
| 原创样板与专业补充 | data/editorial/starter-v1.json、cs-http-v1.json、[说明](../data/editorial/README.md) |
| 本地审阅板 | [editorial-preview.html](../output/phase-03/editorial-preview.html)；脚本 render_editorial.py 可重建 |
| 数量/缺失/来源报告 | [data-quality.json](../output/phase-03/data-quality.json) |
| 本阶段验收 | [stage-03-audit.md](stage-03-audit.md)、output/phase-03 截图与检查记录 |
| 部署与备份 | infra/systemd、infra/apache、scripts/deploy.py、backup_database.py；实际备份在忽略的 .runtime/backups |

## 验证及处理的问题

API/数据测试共 13 项，涵盖真实 PostgreSQL 的幂等、事务回滚、发布隔离、版本不可覆盖、多义隔离、搜索/分页和复用 prepared plan 的有界执行。临时数据库升/降/升验证通过；应用库迁移前已做私有备份，未对应用库降级。

浏览器 4 项，覆盖搜索、翻页、空结果、五导航、三方向、404、手机不溢出，以及本地草稿答案/图示；最终测试通过 HTTP 80 入口。API 停止/恢复与点击重载也通过 80 验证。仍有上游 Starlette/httpx 弃用提示，不是测试失败。

实际修复：限制 ON CONFLICT 只跳过主键身份重复；修正 CLI 错误 cn 别名依赖；缩小占据搜索入口的空态；限定唯一 active 指针，在线数量读取同批次事务固化的报告并用测试对照实际行数，补 prepared query 回归。同机浏览器验收曾触发 SQL/HTTP 超时及明显换页压力，未提高超时或自动重试掩盖；API 启动预热有界连接池，本项目运行时配置 MemoryLow 和 MemorySwapMax=0，浏览器限制渲染进程、关闭 GPU。当前部署检查还逐页验证三个词库，而不只检查 /health。不要并行运行导入/服务变更与浏览器验收，不改其他进程或全局内核设置。

## 继续沿用与限制

- 正式产品规范、44 项功能矩阵、设计 tokens 继续有效；design/step-01 SVG/PNG 未改。阶段 2 截图保留，阶段 3 截图另存。
- 原站公开考察已有证据；登录后 ielts0 今日任务仍未核实，不伪造同步、排程或账号观察。原型在 prototypes/early，不迁作生产用户数据。
- data/catalog.json 与旧 SQLite 仍是原型的 51 条 CS 基线；正式 PostgreSQL 是 56，不能为了统一数字删新增数据或篡改旧来源。
- shadcn skill 已在本机安装；复用组件、设计与 Chromium，不重装或重新下载词表。没有新外部 AI 服务、照片或音频素材。
- 没有账号/会话/收藏/练习会话/FSRS/正式发布流程。发布审核人引用目前未绑定用户表；结构性约束不等于完整授权。
- 尚无真实手机/读屏、完整并发容量、完整安全或学习效率实证。原始数据与专业样板还需教学审核，计算机英语只扩了一个小子域。
- 备份已生成，但真实用户数据启用前仍需定期备份及恢复演练；不能把 Web 回滚当数据库恢复。

## 下一次唯一任务：第 4 步账号与记录

1. 读取本交接、产品/架构规范，检查 Git 和服务状态，不重搭框架、重复下载或导入词表。
2. 实现身份与会话、用户隔离、收藏/重点/偏好，及访客试学存储和迁移契约；不伪造云端保存成功。
3. 明确生产登录提供方配置与本地开发入口边界；当前无身份提供方凭证或自有域名，不把未配置的第三方登录按钮冒充可用。
4. 在实际需要处加入用户记录模型与迁移，验证越权、会话/CSRF、幂等访客迁移和刷新恢复；发布角色/审核人绑定按身份设计处理，不提前实现全量第 9 步编辑后台。
5. 继续经 HTTP 80 测试；涉及真实账号凭证前规划 HTTPS，保留既有 443 服务，不能凭端口要求推断可覆盖其他项目。
6. 审计、验收、交接、部署本阶段变更、本地 Git 提交后结束，不跨第 5 步学习页。

复制指令：

> 执行第 4 步：读取 docs/checkpoint.md，基于现有内容模型实现账号/会话与用户隔离、收藏/重点/偏好及访客记录迁移契约。只完成本阶段，验证必要安全与恢复行为，经现有 80 入口部署验收，更新交接并提交 Git。
