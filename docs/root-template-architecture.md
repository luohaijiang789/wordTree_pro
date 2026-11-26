# 通用横向树模板

用户最新决定：先固定一套节点、边和横向布局，再增加数据。able 与 -able 放在同一棵大树、同一个入口下；词源不同在分支说明中解释，不按词源拆学习入口。本阶段仅整理现有内容，不新增词根或单词。

## 数据到页面

`课程 JSON → 结构校验 → 来源核对 → 版本发布 → 同一横向树组件`

生产内容用 `diagram.tree = { root_id, nodes, edges }`。节点三种：root 总主题、rule 中间规则、word 单词卡。单词节点用 word 引用课程义项，不重复抄写词性和释义；其他节点用 title / meaning。边用 source / target 引用节点 id，label 为图上的短规则，explanation 为详情中的完整解释。

```json
{
  "root_id": "able-root",
  "nodes": [
    {"id":"able-root","kind":"root","title":"able","meaning":"能力与可……的"},
    {"id":"ability-rule","kind":"rule","title":"独立词 able","meaning":"能够；能力"},
    {"id":"suffix-rule","kind":"rule","title":"后缀 -able","meaning":"可……的；值得……的"},
    {"id":"able","kind":"word","word":"able"},
    {"id":"readable","kind":"word","word":"readable"}
  ],
  "edges": [
    {"source":"able-root","target":"ability-rule","label":"独立词用法","explanation":"从能够做某事理解能力词族。","basis":"grouping"},
    {"source":"able-root","target":"suffix-rule","label":"后缀用法","explanation":"对照可……的后缀，不把两条历史来源混为一谈。","basis":"grouping"},
    {"source":"ability-rule","target":"able","label":"核心词","explanation":"be able to do 表示能够做某事。","basis":"modern_form"},
    {"source":"suffix-rule","target":"readable","label":"read + -able","explanation":"从读这个动作变成可读的、易读的描述。","basis":"modern_form"}
  ]
}
```

以上是格式示例，不是完整课程。每棵树的单词节点与该课义项严格一一对应。非单词节点不冒充词条，不计入单词数，不生成词义外键。

## 一套布局

统一从左向右排列；节点两行：英文单词、词性与核心中文。规则节点也只有标题、含义两行。浅绿底、深绿起点、蓝紫词卡沿用已认可的 able 设计。例句、记忆、易错点、来源在同一说明面板展示；音标和音节不塞进图卡。

点击词卡显示从起点到它的完整路径，并高亮对应边。中间规则节点用于真正的分支，点击可聚焦该子树；总览、滚动和缩放共用。没有按词根名称写的样式和布局条件。标题与必要操作一行，分支切换另行；删除重复说明/统计/图例区，底部词条单行横滚，把空间留给树图。手机专项暂缓。

able 大树分“独立词 able”和“后缀 -able”；后缀下可继续分现代构词与历史形式。re-、bio-、act 和 possible 同样只通过节点和边描述，不另写组件。目录只显示合并后的 able，旧 -able 地址转到这个入口。

## 校验与存储

校验节点 id 唯一、根存在、n−1 条边、非根恰好一个父节点、全部可达；拒绝循环、断链、游离词、缺少规则说明和错引单词。边的 basis 区分 grouping（组织分支）、modern_form（现代形式）、historical（历史关联）；历史边必须有 HTTPS 来源。不能把记忆联想冒充词源，也不能把 able→ability 说成直接拼接。

沿用 PostgreSQL 的版本化课程/义项/diagram JSON，不增加树专用表或数据库迁移。已发布旧 JSON 不改；旧 root_word、clusters 等由一个兼容边界读取，新树不再使用这些布局字段。别名记录在课程数据，不在前端硬编码某个 slug。目录和词库数量统一计算有效入口。

## 后续只加数据

Claude Code 根据确定词单和本模板写隔离 JSON 草稿，主维护者核对后发布。新增课程不得修改树组件/CSS；若出现真正不适用的内容，再先修订契约，不打某个词根的补丁。

本阶段把原六课整理为五棵树、六十条词条，证明同一个组件能承载：单一起点、多层派生、中间规则、前缀、后缀、组合形式及历史形式说明。保持其他模块不变，审计、测试、截图、更新交接、本地提交后结束。下一唯一任务是依据固定模板扩充课程数据。
