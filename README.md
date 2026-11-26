# WordTree Pro

当前首版重点是无需账号的可视化学习：[看图学英语](http://lhj.bbroot.com/pictures)、[词根词缀](http://lhj.bbroot.com/roots)、[概念与流程](http://lhj.bbroot.com/concepts)。15 个主题、131 条跨主题学习词条（128 个不同拼写），包含人体/房间/商场/厨房/机场、act/re-/-able/bio-、水循环/HTTP 等。支持点击图中词条、详情、构词色块、音节/音标、设备朗读、词源与遮挡回想。act 已有分层构词路径，其他词缀图有记忆分区。词根图卡采用“单词 / 词性与中文”两行模板，音标与音节留在详情。-able 后缀（16 词）、able（7 词规则树）和 possible（5 词）分别成课；从词根目录打开主题默认进入全页导图，可总览、分区聚焦和展开词条说明。当前只完善 [able 桌面模板](http://lhj.bbroot.com/explore/ielts/able-family?view=map)：7 词、6 条规则，按路径学习；其他词根不扩充，手机专项暂缓。

另有 3 组 / 24 条经初审的隔离草稿和 Mermaid 本地审阅板，尚未发布，不计入上述数量。

这是项目来源核对版，尚非独立专家审定；音标口音与格式未统一，朗读依赖设备，不保存学习成绩。原始导入词库与正式教学内容分开。当前方案见 [学习内容](docs/learning-content.md)，最新验收见 [交接](docs/checkpoint.md)。早期设计与阶段记录保留作为历史，不代表当前导航或完成范围。


专注雅思、托福、计算机专业英语。**第 4 步内容学习系统已落地，并部署在本服务器**：Next.js + TypeScript + shadcn/ui，FastAPI + PostgreSQL，Alembic 迁移，systemd 常驻运行。测试入口为 **http://lhj.bbroot.com/**（80 端口），Apache 代理到 Next :3000。

当前三个学习模块由 PostgreSQL 中发布的版本内容提供，原始词表可另行检索。历史三组、13 个义项的草稿版本保留。尚无账号、个人记录或 FSRS。

## 开始与维护

- [交接记录](docs/checkpoint.md)：当前可用内容、下一步唯一任务。
- [分次计划](docs/execution-plan.md)：每次只做一个阶段，审计、验收并创建本地 Git 提交。
- [服务器部署](docs/deployment.md)：初始化、构建、启停、日志、配置与恢复。
- [当前 able 模板验收](docs/stage-05-06-audit.md)：版本、检查结果与限制。

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.lock
# 首次需要安装并启动 PostgreSQL，再创建私密配置与数据库
.venv/bin/python scripts/bootstrap_database.py
npm run db:upgrade
.venv/bin/python scripts/import_catalog.py
# 开发模式，与生产服务占用相同端口，先停本项目生产服务
npm run dev
```

生产部署：

```sh
.venv/bin/python scripts/backup_database.py
.venv/bin/python scripts/publish_learning.py
NODE_OPTIONS=--max-old-space-size=1024 npm run build
.venv/bin/python scripts/deploy.py
.venv/bin/python scripts/install_http_proxy.py --host lhj.bbroot.com --alias 47.254.85.14
```

浏览器直接使用 http://lhj.bbroot.com/（80），不加 :3000。Next 后端仍在 3000；API/数据库仅监听本机。其他 Apache 站点及 443 服务保留。不要把整个仓库公开托管。

## 项目结构

```text
apps/web/                  正式 Next.js 应用、UI、自动生成 API 类型
services/api/app/          配置、版本化内容模型、健康检查、词库/检索 API
services/api/migrations/   Alembic 迁移
services/api/tests/        后端基础测试
infra/                    systemd 服务与 Apache :80 模板
scripts/                  开发、构建、部署、导入与审计
prototypes/early/          归档的早期零依赖学习原型
design/step-01/            已验收的 SVG/PNG 设计稿与评审板
data/                     来源锁、许可、原创样板；大词表忽略 Git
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
| 计算机英语 | 56 | translate-skill 51 条种子 + 项目 5 条网络术语补充，待审核 |

见 [数据说明](data/README.md)、[来源锁](data/sources.lock.json) 与 [许可](data/licenses/)。雅思与托福重叠 2,911 个标准化词形，并非官方完整考试词表。已有快照保留在本地，不重复下载；`python3 scripts/import_vocabulary.py --offline` 可以重建忽略 Git 的 JSON 与 SQLite。正式 PostgreSQL 导入报告见 [质量报告](output/phase-03/data-quality.json)；原型目录仍保留原始 51 条 CS 种子基线。模型与事务规则见 [内容模型](docs/content-model.md)，原创课程样板可打开 [本地审阅板](output/phase-03/editorial-preview.html)。下一阶段仅做内容深化与扩充。

参考站：[wordtree.cn](https://wordtree.cn/)。已考察公开功能，登录后今日任务仍未核实。界面与教学样例为本项目重新设计，未导入原站付费词库或素材。shadcn 组件代码遵循随附 [MIT 许可](data/licenses/shadcn-ui.MIT.txt)。
