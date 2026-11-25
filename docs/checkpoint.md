# 项目交接记录

更新日期：2026-11-25。

## 当前阶段

**第 2 步工程底座已完成，并按用户要求部署在本服务器。下一任务只有第 3 步：数据与内容模型。** 每阶段继续执行审计、验收、交接与本地 Git 提交；本地提交不代表已推送远程。实际提交用 `git log -1 --oneline` 查看，不把自身哈希写入同一提交。

## 当前已经可运行

- 正式 Web：Next.js/TypeScript/Tailwind/shadcn，桌面五入口、手机四入口、三类词库介绍与详情、loading/error/404、实时服务状态。课程与个人记录明确筹备状态，不使用设计演示统计。
- API：FastAPI、SQLAlchemy/psycopg、OpenAPI 类型生成，健康检查与三类方向元数据。目录是代码元数据，不是已发布课程。数据库或迁移未就绪时 API 返回 503。
- PostgreSQL：首个 Alembic 迁移只有 service_metadata 与版本记录。词形、义项、课程、用户表尚未建立。
- 生产服务：wordtree-web / wordtree-api 由 systemd 管理并启用开机启动；实际命令与恢复说明见 [deployment.md](deployment.md)。Web 监听 0.0.0.0:3000，API 127.0.0.1:8100，DB 127.0.0.1:5432。不要动现有 80/443/8000 服务。
- 本机与内网接口可用；出口公网地址查询为 47.254.85.14，但服务器回连其 3000 端口超时，公网连通尚未验收。UFW inactive，iptables 默认 ACCEPT。没有因此改无关网络服务或云端配置。
- 凭证仅在权限 600 的忽略文件 .env；Web unit 只拿非敏感配置。不要打印、提交或覆盖真实凭证。

## 工程与证据

| 内容 | 位置 |
| --- | --- |
| 正式 Web / UI / 类型 | apps/web；API 类型由 npm run api:types 生成 |
| API / 迁移 / 测试 | services/api/app、migrations、tests |
| 构建 / 部署 / 服务 | scripts、infra/systemd；本地 .runtime/releases 与 current 链接忽略 Git |
| 实际版本与验收 | [stage-02-audit.md](stage-02-audit.md) |
| 应用截图与恢复证据 | output/phase-02 |
| 归档原型 | prototypes/early；npm run prototype 后本机 5173/prototypes/early/ |
| 正式设计 | [设计板](../design/step-01/index.html)、产品规范、44 项功能矩阵与设计决策仍是后续业务依据 |

官方 shadcn skill 已安装在 /home/admin/.codex/skills/shadcn；组件代码已提交，生产运行不依赖技能目录。CLI 生成完成后移除项目 CLI 依赖，避免其间接漏洞；npm 审计为 0 项。生成组件 cn 导入错误、软 404、rewrite hydration 与错误恢复重试问题已实际发现并修复。

## 验证与维护

生产构建、TypeScript、6 项 API 测试、2 项生产浏览器用例通过；真实临时数据库完成新库/升级/降级/再升级就绪探针验证。浏览器覆盖五入口、三方向、HTTP 404、服务状态、390/768/1440px 与 pageerror；实际 API 停止、恢复、点击重载成功。测试有上游 Starlette/httpx 弃用提示，不是业务失败。

可复现命令、版本锁与检查边界见阶段验收。API 故障演练脚本会短暂停止本项目 API，只在维护时运行；普通浏览器测试不重启服务。服务已经恢复并保持运行。项目审计保留来源/许可、候选文件及敏感信息检查；设计画板与 PNG 未改，来源收据只刷新工程相关文档/工具条目。

用户已授权在本服务器监听 0.0.0.0 部署与迭代，本项目服务范围内构建/重启无需反复确认。新外部服务、变更其他项目端口或覆盖已有数据不由该授权推导。

## 继续沿用，避免重做

- 已实际考察原站公开功能，证据见 [site-audit.md](site-audit.md)；用户指定登录后 ielts0 今日任务仍未核实，不虚构账号内行为。
- 本地雅思 5,040、托福 6,974、计算机术语 51 条，来源锁/许可/原始快照保留。不要重复下载。离线重建：python3 scripts/import_vocabulary.py --offline。
- 原始词表属于 imported，尚未成为审核课程。SQLite 是导入缓存，不替代正式 PostgreSQL 数据库。
- 原型的 localStorage、样例词组/自评不是生产账号记录；本阶段没有迁移它们。
- 无账号、FSRS、练习会话、内容发布、图片/音频正式资产或生成 worker。没有完成真机/读屏/PWA、学习效果、完整安全或公网业务验收。
- 约 1.6GB 内存服务器用 standalone + systemd 与原生 PostgreSQL，暂不加 Docker；构建设置 NODE_OPTIONS=--max-old-space-size=1024，webpack 单 worker。

## 下一次唯一任务：第 3 步数据与内容模型

1. 读本交接、产品规范、架构与现有迁移，检查 Git/运行状态，不重搭框架。
2. 建词形、义项、词库归属、关系、素材、例句与题目等正式模型和迁移；明确草稿/审核/发布边界。
3. 接入已有本地来源，设计可重复导入、去重、来源追踪与质量报告，不把 imported 自动发布。
4. 为三个方向产出少量可审核课程样板；计算机英语按许可和子领域扩充，不用粗略关键词凑数量。图示/题目必须对应正确义项。
5. 做数据与迁移必要测试，若更新网站则重新构建部署本项目服务；不跨入第 4 步账号或后续学习排程。
6. 审计、验收、更新交接，检查暂存区并创建本地 Git 提交，保持服务运行后结束。

复制指令：

> 执行第 3 步：读取 docs/checkpoint.md，在现有 Web/API/PostgreSQL 底座上建立正式内容模型，接入已有本地词表，产出质量报告与少量可审核课程样板。本次只完成第 3 步，审计验收、更新交接、部署本阶段改动并创建本地 Git 提交。
