# 技术与技能调研记录

第 2 步落地补记：正式 Web/API/PostgreSQL 已安装并锁定版本，官方 shadcn skill 已安装且按组件文档使用；生成后移除 CLI 依赖，生产不依赖开发者技能目录。Playwright 测试复用已有 Chromium。服务器采用原生 systemd 部署，详情见 [阶段验收](stage-02-audit.md) 与 [部署说明](deployment.md)。下述早期“待安装”描述保留为调研时点记录。

调研日期：2026-11-25。针对已经写出的产品方案与实现架构核验，不以技能数量决定设计质量。下述结论是本项目的取舍；链接指向核验过的官方文档或上游代码。后续已补做 [原站真实浏览器考察](site-audit.md)，其中发现原站实际交互比初次静态抓取更完整，相关结论已回填方案与架构。

## 1. 前端与图示

| 选项 | 观察与项目取舍 |
| --- | --- |
| Next.js | 官方支持 Node 和 Docker 部署。项目需要公开词条页与登录后工作台，选它统一路由与页面交付；业务仍由 FastAPI 负责。见 [部署说明](https://nextjs.org/docs/app/getting-started/deploying)。 |
| React Flow | 有节点/边、键盘和读屏能力。适合交互词族和概念图；采用它不等于自动满足无障碍，需要配置与验收。见 [无障碍说明](https://reactflow.dev/learn/advanced-use/accessibility)。 |
| SVG / HTML | 本项目决定用于简单流程、构词分段、对照表与结构标注；内容易于搜索，便于文字替代。纯展示图不必启动完整画布。 |
| Canvas | 暂不作为所有内容的统一容器。后续若发现大规模节点、自由绘制等明确需求再引入，配套提供文字替代与键盘交互。 |
| shadcn/ui | 官方将组件源代码交给项目定制。用于基础组件，项目另建适合学习场景的视觉规范。见 [官方介绍](https://ui.shadcn.com/docs)。 |

React Flow 文档提醒留意节点/边更新引发的重渲染。项目采用主题子图、分层展开与局部状态，验证具体版本后再决定编译器/手动 memo 策略，不照搬旧版本性能建议。见 [性能指南](https://reactflow.dev/learn/advanced-use/performance)。

## 2. 后端与复习调度

| 选项 | 项目取舍 |
| --- | --- |
| FastAPI | 复用本地 Python 导入流程，集中实现学习与内容 API。耗时生成走 worker，不在请求链路等待。官方对并发和计算并行有明确区分，`async` 不会自动把图片生成等计算任务变快。见 [并发说明](https://fastapi.tiangolo.com/async/)。 |
| PostgreSQL | 正式多用户服务从第一版使用；事务用于事件/排程原子提交，关系表支持内容与词库归属。 |
| pg_trgm | 官方提供相似字符串查找与索引支持。用于英文拼写模糊检索，不能等同于通用中文语义搜索。见 [模块文档](https://www.postgresql.org/docs/current/pgtrgm.html)。 |
| py-fsrs | 上游提供卡状态、四级评级、后续排程与可序列化日志，采用 MIT 许可；用适配器封装，时间统一 UTC。见 [README](https://github.com/open-spaced-repetition/py-fsrs)、[许可](https://github.com/open-spaced-repetition/py-fsrs/blob/main/LICENSE)。 |
| 向量库 / 图数据库 / Redis | 当前规模未证明需要，首版不引入。搜索、关系和任务表优先由 PostgreSQL 承担，测到瓶颈再拆。 |

FSRS 是排程工具，不能替代清晰义项、可靠练习和教学审核；其预测值也不是已经验证的个人学习成绩。

## 3. 词库

已核验两个仓库的许可、固定提交，并实际下载。详情见 [数据说明](../data/README.md) 与 [锁文件](../data/sources.lock.json)。

| 来源 | 已生成的集合 | 限制 |
| --- | --- | --- |
| [ECDICT](https://github.com/skywind3000/ECDICT) | 雅思 5,040；托福 6,974 | 依据上游标签，非官方完整考试词表；有缺失音标 |
| [translate-skill](https://github.com/CompPsyUnion/translate-skill) | 计算机术语 51 | 仅双语术语种子，缺音标、专业释义、例句与分组 |

下一步计算机词库按数据结构、算法、操作系统、网络、数据库、软件工程、安全、AI 分域扩充。新来源先核许可和字段，再导入；技术文档用于审核义项与使用场景，避免直接把未经整理的整篇文章当成词库。

## 4. 技能调查与安装判断

已使用官方 `skill-installer` 的目录查询，确认当前官方可安装目录含 Playwright 与 Figma 系列；本机可用技能还包括 Sites、Visualize、Imagegen、skill-creator。未安装新 skill 或运行正式前端初始化工具。后续为实际考察原站，通过 npx 使用 Playwright CLI，并使 Chromium 可运行；这不等于已经安装 Playwright skill 或完成自建应用的浏览器验收。

| 技能 | 当前情况 | 决策与理由 |
| --- | --- | --- |
| Sites | 会话中已可用 | 已用于本地原型流程；够用来组织页面设计，不要求因此部署 |
| Visualize | 会话中已可用 | 制作解释性互动概念样例时按需使用；生产图示仍保留仓库源代码 |
| Imagegen | 会话中已可用 | 真正开始制作插图时使用；不替代有真实来源的照片 |
| shadcn 官方 skill | 未安装；已核官方说明 | 建正式 React 工程并生成 `components.json` 后建议补装，帮助组件组合与 API 一致；当前纯静态草稿无此配置，先装收益低 |
| `frontend-design` | 已查阅 Anthropic 上游说明，未安装 | 可补充视觉方向和自评流程；当前已有设计能力，非架构前置依赖。采用时保留项目自定的教学规范 |
| Playwright | 官方 skill 未安装；CLI 和 Chromium 已实际用于原站考察 | 正式开发时仍可补 skill，建立稳定验收流程；本轮已取得原站桌面/窄屏截图，尚未验收自建原型 |
| Figma 系列 | 官方目录可安装，当前无 Figma 文件工作流 | 需要共享可编辑设计稿时再接入；仅安装 skill 不会自动获得 Figma 会话或文件权限 |
| 项目自定义教学/UI skill | 尚未建立 | 经几轮内容样板验证后再固化，记录关系规则、色彩语义、练习约束与验收；现在写死容易固化未验证假设 |

shadcn 官方技能会读取项目配置来理解框架、别名、组件等，因此将安装时机放在工程初始化之后。见 [官方技能说明](https://ui.shadcn.com/docs/skills)。`frontend-design` 的判断依据是 [上游说明](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)。Playwright 技能来自 [官方技能仓库](https://github.com/openai/skills/tree/main/skills/.curated/playwright)，真实浏览器测试能力见 [Playwright 文档](https://playwright.dev/docs/intro)。

明确区分：**skill 是工作方法，UI 组件是代码依赖，浏览器是验证运行时**。三者分别选择，不能靠装一个“UI skill”代替完整工程。

## 5. 已知缺口与进入开发的顺序

1. 已完成设计方案、架构方案、来源与技术核验；不声称生产服务已实现。
2. 原站已完成公开学习功能的真实浏览器操作和窄屏截图；自建原型仍需独立验收滚动、触屏、焦点、字号与弹层。原站登录后流程仍缺验证，详见考察记录。
3. 计算机种子集需扩充；所有批量词条仍待义项审核，图像/词根批量生成尚未开始。
4. 下一开发阶段先初始化工程、确定兼容版本、安装项目所需组件与验证工具，再做 API/数据库骨架与少量完整学习课。
5. 完成在线会话/持久化/调度后，再扩大素材生产和优化效果；具体安装与依赖变更随此阶段执行，本轮保持方案可审阅。
