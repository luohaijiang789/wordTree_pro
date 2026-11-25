# 第 2 步：工程底座验收

日期：2026-11-25。范围为 Web/API/PostgreSQL 工程、统一 UI、真实空态及用户授权的本服务器部署；下一步仍是数据与内容模型，不提前开放未审核词表或模拟学习记录。

## 实现与决策

- npm workspaces 管理 `apps/web`；旧静态原型移至 `prototypes/early`，保留数据加载并修正相对路径。正式网站不公开仓库与原始词表。
- Next.js App Router、TypeScript、Tailwind、shadcn/ui；五个桌面入口与四个手机入口、三方向详情、服务状态、loading/error/404。视觉 tokens 来自正式设计。课程、复习、生词本与工作台明确筹备状态，不制造进度、签到或假账号。
- FastAPI 提供 liveness、基于真实数据库和 Alembic head 的 readiness、三方向元数据 API；元数据目前是代码配置，不声称已是课程表。OpenAPI 生成前端类型，业务 API 不在前端重复建模。
- Alembic 首次迁移仅建立 service_metadata 与版本表；词形、义项、课程及用户模型留给后续阶段。
- 根据现有约 1.6GB 内存、已占用 80/443 的服务器，落地原生 PostgreSQL + systemd + Next standalone；暂不引入 Docker/worker，理由与运维入口见 [部署说明](deployment.md)。
- 官方 shadcn skill 已安装在开发者技能目录；当前项目组件由 CLI 4.23.0 生成并提交。安装该技能不是生产运行前提。生成工具引入的四项间接 moderate 告警通过移除运行不需要的 CLI 依赖消除，未使用强制降级。生成组件的 cn 别名被 CLI 错写，已修正并移除误加的 cn 包。
- 修复流式渲染下无效词库返回 HTTP 200 的软 404，以及 rewrite 后导航初始状态不一致产生的 React hydration 错误；由浏览器 HTTP 状态和 pageerror 检查覆盖。
- 真实停止 API 后验证错误恢复，发现只 reset 错误边界未重新请求 Server Component；改为重新加载页面，恢复 API 后重新获取服务端内容。

## 版本锁定

| 层 | 实际安装版本 |
| --- | --- |
| Node / npm | 22.23.4 / 12.2.1 |
| Next / React / TypeScript | 16.4.6 / 19.3.1 / 5.9.3 |
| Tailwind / Radix / Playwright | 4.3.5 / 1.8.1 / 1.65.1 |
| Python / FastAPI / Uvicorn | 3.12.3 / 0.165.0 / 0.54.0 |
| SQLAlchemy / Alembic / psycopg | 2.1.9 / 1.20.1 / 3.3.9 |
| PostgreSQL | 16.15 |

精确依赖在 package-lock.json 与 services/api/requirements.lock。组件代码所用上游 MIT 许可另存于 data/licenses/shadcn-ui.MIT.txt；不将上游默认图示或付费词库混入课程。

## 验收记录

| 检查 | 最终结果 |
| --- | --- |
| 生产构建 / TypeScript | 通过；webpack 单 worker；standalone 独立版本已激活 |
| API 测试 | 6 passed，覆盖健康/缺迁移/断连接、三方向、错误、生产 docs |
| 真实 PostgreSQL | 临时新库未迁移 → upgrade → downgrade → upgrade，探针结果符合预期；临时库清理，应用库未降级 |
| 生产浏览器 | 2 passed；五入口与三详情、同源 API、HTTP 404、服务状态；1440/768/390px 无整页横向溢出；未捕获 pageerror |
| API 故障恢复 | 停 API 显示错误，启动并点击重新加载恢复；finally 保证恢复服务 |
| 常驻运行 | 两个 unit active/enabled；0.0.0.0:3000、127.0.0.1:8100/5432；本机及内网接口健康 |
| 依赖 | npm audit 0 项，npm ls 与 pip check 通过 |
| 敏感信息 | 候选文件未包含实际数据库密码；.env 权限 600，standalone 不含 .env，Web unit 环境无 DATABASE_URL |
| 项目基线 | 候选体积、来源/许可、Markdown 链接、设计收据、原型 JS 与全部 Python 语法检查通过；提交前另查 staged diff |
| 公网 | 回连出口公网地址 3000 超时，尚未验收；UFW inactive，iptables 默认 ACCEPT |

截图与恢复证据保存在 output/phase-02；记录以本阶段最终检查为准。首次浏览器测试曾因软 404、hydration、重试不重新请求而失败，均修复并重验，未掩盖失败发现。

当前实际请求链路：

```mermaid
flowchart LR
  B[浏览器] --> W[Next.js · 0.0.0.0:3000]
  W -->|同源 API 转发 / 服务端请求| A[FastAPI · 127.0.0.1:8100]
  A --> P[(PostgreSQL · 127.0.0.1:5432)]
  S[systemd] -.管理.-> W
  S -.管理.-> A
```

边界：测试覆盖当前工程，不代表学习业务已经完成、已通过完整安全审计或学习效率验证。Python 测试目前有 Starlette 对 httpx TestClient 的上游弃用提示；测试可用，后续升级测试客户端时处理。npm 审计只反映当次数据库的已知告警，不保证不存在未知漏洞。

设计 SVG 与 PNG 本阶段未改；source-hashes 收据保留其哈希，仅刷新随工程阶段更新的文档/工具条目，不将旧设计截图冒充新应用截图。
