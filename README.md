# WordTree Pro

专注雅思、托福、计算机专业英语。当前交付是**本地词库底座 + 可点击教学设计原型**，还不是完整学习产品。

当前先做方案评审，按以下顺序阅读：

**第 1 步正式设计已完成。** 可以先打开 [设计评审板](design/step-01/index.html) 或 [桌面/手机预览](design/step-01/preview.png)。正式产品规范见 [product-spec.md](docs/product-spec.md)，复刻范围见 [44 项功能矩阵](docs/feature-matrix.md)。

1. [产品与教学设计](docs/design.md)：高效学习的流程、页面和教学形式。
2. [实现架构](docs/architecture.md)：模块、数据模型、接口、复习一致性、部署和开发阶段。
3. [技术与技能调研](docs/research.md)：技术依据、前端/UI skill 是否需要安装、已知缺口。

补充：[原站逐项考察与截图](docs/site-audit.md)。已实际操作公开旧/新导图、词条详情、两种练习、精读/漫画阅读与工作台设置；用户指定的登录后今日学习流程仍待核实。现有静态原型尚未达到完整复刻基线。

正式开发采用 Next.js + TypeScript + shadcn/ui、FastAPI、PostgreSQL、FSRS；当前静态页面仅为交互草稿，正式服务尚未实现。

## 分次执行

后续每次只执行一个步骤，完成并验收后交付。顺序、范围及可复制指令见 [分次执行计划](docs/execution-plan.md)，当前进度与下一任务见 [交接记录](docs/checkpoint.md)。第 1 步已交付并完成设计阶段检查；下一步是第 2 步工程底座，尚未自动开始。

每阶段须完成审计、验收、交接和本地 Git 提交。执行约定见 [AGENTS.md](AGENTS.md)，首轮阶段审计见 [stage-01-audit.md](docs/stage-01-audit.md)。基线检查命令为 `python3 scripts/audit_project.py`，不下载数据或修改项目文件。

## 本地查看

环境：Python 3.10+、Node.js 18+；无第三方依赖。

```sh
python3 scripts/import_vocabulary.py
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。首次导入需要网络；下载后可以断网重建：

```sh
python3 scripts/import_vocabulary.py --offline
npm run check
```

静态服务仅用于本地设计评审，勿直接用于生产托管整个仓库。直接双击 HTML 可体验示例课程，但浏览器一般会阻止本地词库 JSON 请求。

## 已落地

| 词库 | 去重后条目 | 来源 | 当前定位 |
| --- | ---: | --- | --- |
| 雅思 | 5,040 | ECDICT 的 `ielts` 标签 | 初始考试词表，待教学校对 |
| 托福 | 6,974 | ECDICT 的 `toefl` 标签 | 初始考试词表，待教学校对 |
| 计算机英语 | 51 | translate-skill 的 CS 术语表 | 双语术语种子集，待扩充 |

数字来自本地导入结果，详见 [数据目录](data/catalog.json)。雅思与托福重叠 2,911 个标准化词形。它们不是官方完整考试词表。计算机术语不是完整学科词库。

原型提供三个方向切换、词根地图/列表、示例分组筛选、词条解释、浏览器朗读、生词收藏、主动回想、重练队列，以及可搜索、分页的完整本地导入词表。教学工作室提供网络流程图、概念对照表、叶片结构插图。教学内容是人工编写样例，与未审核的批量导入数据分开。

学习自评与收藏保存在 `localStorage`。未实现账号、云端同步、考试日期计划、正式间隔复习、全词库关系图、实物照片库或自动内容生成。自评“想起来了”不代表长期掌握。

## 文件

- [设计方案](docs/design.md)：产品结构、图示选择、内容生产、学习闭环与分阶段路线。
- [数据说明](data/README.md)：字段、来源、许可、质量和重建方法。
- `data/raw/`：本地原始快照，忽略 Git。
- `data/processed/`：三类 JSON 和 SQLite，本地生成，忽略 Git。
- [sources.lock.json](data/sources.lock.json)：固定提交、原始文件大小和 SHA-256；重建会校验。
- [licenses/](data/licenses/)：保留两份上游 MIT 许可。
- `data.js`：人工编写教学样例，不冒充完整词库。
- `index.html`、`app.js`、`styles.css`、`studio.css`：零依赖设计原型。

## 验证

已运行 JavaScript 语法检查、离线词库重建、来源哈希验证与 SQLite 完整性检查。后续已用 Chromium 真实考察原站并保存桌面/窄屏截图，但自建静态原型尚未完成浏览器验收；两者不可混为一谈。正式开发仍需做本项目自身的桌面及手机验收。

参考站：[wordtree.cn](https://wordtree.cn/)。保留其分组学习思路，界面与教学样例为此项目重新设计，未导入原站付费词库或素材。
