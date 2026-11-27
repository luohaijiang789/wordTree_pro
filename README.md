# WordTree Pro

日常对话第5.12版采用暖白书页主题、专注单课和两句分段听读，设置与参考按需展开；角色练习衔接换条件表达。内容和本机首次作答沿用。调研与设计见[对话界面方案](docs/dialogue-design-2026-11-27.md)。

2026-11-27 日常英语优先：[/concepts](http://lhj.bbroot.com/concepts) 已改为日常场景对话，首批 12 场景、24 条路径、192 轮双语对话。共享模板支持听读、换角色回应、替换细节、变化分支与迁移表达；首次作答和手工自查单独记录，不自动评分口语。原七课保留在[学术与技术](http://lhj.bbroot.com/concepts?track=academic)。范围与生产约定见[日常对话说明](docs/daily-dialogue-handoff.md)。

面向雅思、托福与计算机英语的四个学习模块：

- [看图学英语](http://lhj.bbroot.com/pictures)：按场景定位物体和词义，支持全页查看、缩放、查词与完整说明。
- [词根词缀](http://lhj.bbroot.com/roots)：数据驱动的横向词族树，规则、例句和词源按需展开。
- [概念与流程](http://lhj.bbroot.com/concepts)：用具体案例分步理解、对照关系、做情境判断并练习英语解释。
- [语境应用](http://lhj.bbroot.com/practice)：看图配对、概念情境判断、语境填空、易混词辨析及短句自主对照，首次作答/提示/重试分开记录。

2026-11-27看图扩充加入超市、咖啡馆、火车站、公园、图书馆与实验室，新增6张AI生成插图和50条跨场景教学词条；看图目录共11个主题。插图逐张核对物体与标签，原始SVG课程保留。来源与提示词见data/assets/generated-scenes-v1.json，验收见docs/stage-05-09-audit.md；课程数量随独立审核发布变化，以现场为准。

2026-11-27概念板块升级为7课56条义项词条：HTTP、网页与数据、调试、资源行动、水循环、研究证据、城市通勤。含31个案例步骤、21组概念对照、28道逐选项反馈的情境题和7个表达任务；目录计数只统计概念课程，支持方向筛选和术语/中文检索。课程模型与扩充约定见[概念课程约定](docs/concept-course-handoff.md)，来源/验收见[第5.10记录](docs/stage-05-10-audit.md)。

无需账号。练习记录只在当前浏览器，可恢复或清除；短句表达不自动评分，不宣称长期掌握或已验证学习效果。原始导入词表是检索底座，不是审核课程。6条新词/短语暂无单独核实的音标，明确留空，其他保留固定词典的记音约定。

Next.js + TypeScript + shadcn/ui，FastAPI + PostgreSQL，使用systemd常驻。本机主入口 **http://lhj.bbroot.com/**，Apache80代理Next :3000，API8100和数据库仅监听本机。账号、云端同步和复习排程尚未实现。当前状态以[交接](docs/checkpoint.md)为准，历史设计不代表当前界面。

## 开始与维护

- [交接记录](docs/checkpoint.md)：当前可用内容、下一步唯一任务。
- [分次计划](docs/execution-plan.md)：每次只做一个阶段，审计、验收并创建本地 Git 提交。
- [服务器部署](docs/deployment.md)：初始化、构建、启停、日志、配置与恢复。
- [最新场景扩充验收](docs/stage-05-09-audit.md)：版本、检查结果与限制。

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
