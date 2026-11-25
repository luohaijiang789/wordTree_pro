# WordTree Pro

专注雅思、托福、计算机专业英语。**第 2 步工程底座已落地并部署在本服务器**：Next.js + TypeScript + shadcn/ui，FastAPI + PostgreSQL，Alembic 迁移，systemd 常驻运行。网站监听 `0.0.0.0:3000`。

当前可以浏览今日、词库探索、三方向介绍、复习/生词本空态、工作台与实时服务状态。课程、账号、个人记录、图示教学及 FSRS 尚未开放；原始词表不是已发布课程。

## 开始与维护

- [交接记录](docs/checkpoint.md)：当前可用内容、下一步唯一任务。
- [分次计划](docs/execution-plan.md)：每次只做一个阶段，审计、验收并创建本地 Git 提交。
- [服务器部署](docs/deployment.md)：初始化、构建、启停、日志、配置与恢复。
- [本阶段验收](docs/stage-02-audit.md)：版本、检查结果与限制。

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.lock
# 首次需要安装并启动 PostgreSQL，再创建私密配置与数据库
.venv/bin/python scripts/bootstrap_database.py
npm run db:upgrade
# 开发模式，与生产服务占用相同端口，先停本项目生产服务
npm run dev
```

生产部署：

```sh
NODE_OPTIONS=--max-old-space-size=1024 npm run build
.venv/bin/python scripts/deploy.py
```

Web 绑定所有 IPv4 网卡的 3000 端口；API 与数据库只监听本机。浏览器使用服务器 IP 加 `:3000`。公网连通性边界见部署说明；不要把整个仓库作为公网静态目录托管。

## 项目结构

```text
apps/web/                  正式 Next.js 应用、UI、自动生成 API 类型
services/api/app/          配置、数据库探针、健康检查、词库方向 API
services/api/migrations/   Alembic 迁移
services/api/tests/        后端基础测试
infra/systemd/            本项目两个服务模板
scripts/                  开发、构建、部署、导入与审计
prototypes/early/          归档的早期零依赖学习原型
design/step-01/            已验收的 SVG/PNG 设计稿与评审板
data/                     来源锁、许可、目录；大词表忽略 Git
docs/                     产品、架构、阶段验收与交接
tests/e2e/                生产服务的浏览器测试
.runtime/                 本地构建版本与配置，忽略 Git
```

## 检查

```sh
npm run typecheck
npm run test:api
.venv/bin/python scripts/verify_database.py
npm run test:e2e
python3 scripts/audit_project.py
```

浏览器测试需要先运行生产服务和 Chromium；默认复用本机缓存。数据库升降级验证只作用于随机新建的临时测试库，需要本机 sudo postgres 权限。审计脚本只读，不下载或改动项目。测试边界与证据见阶段验收。

## 产品与设计依据

[正式设计板](design/step-01/index.html) · [预览](design/step-01/preview.png) · [产品规范](docs/product-spec.md) · [44 项功能矩阵](docs/feature-matrix.md) · [实现架构](docs/architecture.md) · [原站考察](docs/site-audit.md)。

早期原型可运行 `npm run prototype`，本机打开 `http://127.0.0.1:5173/prototypes/early/`；设计板在 `/design/step-01/`。它们是历史设计依据，原型 localStorage 与样例进度不迁作生产记录。手机与桌面正式导航在本阶段已落地；完整学习交互分阶段继续实现。

## 词表来源与边界

| 方向 | 本地导入条目 | 来源与定位 |
| --- | ---: | --- |
| 雅思 | 5,040 | ECDICT ielts 标签，待义项与教学校对 |
| 托福 | 6,974 | ECDICT toefl 标签，待义项与教学校对 |
| 计算机英语 | 51 | translate-skill 术语种子，待扩源审核 |

见 [数据说明](data/README.md)、[来源锁](data/sources.lock.json) 与 [许可](data/licenses/)。雅思与托福重叠 2,911 个标准化词形，并非官方完整考试词表。已有快照保留在本地，不重复下载；`python3 scripts/import_vocabulary.py --offline` 可以重建忽略 Git 的 JSON 与 SQLite。第 3 步将建立正式 PostgreSQL 内容模型与可审核样板。

参考站：[wordtree.cn](https://wordtree.cn/)。已考察公开功能，登录后今日任务仍未核实。界面与教学样例为本项目重新设计，未导入原站付费词库或素材。shadcn 组件代码遵循随附 [MIT 许可](data/licenses/shadcn-ui.MIT.txt)。
