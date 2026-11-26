# able 规则树模板 v2

当前只完善 able，其他词根不扩充。用户要求以一个核心词出发，按可解释的构词规律逐层展开；七个有联系的词比一堆任意分区更重要。

## 结构与阅读

起点为 able。六条边构成一棵树：

```mermaid
flowchart LR
  able["able<br/>adj. 能够的"]
  ability["ability<br/>n. 能力；本领"]
  inability["inability<br/>n. 缺乏能力"]
  unable["unable<br/>adj. 不能的"]
  enable["enable<br/>v. 使能够"]
  disable["disable<br/>v. 禁用；使失效"]
  disabled["disabled<br/>adj. 已禁用的"]
  able -->|"名词形式：abil- + -ity"| ability
  ability -->|"in- 否定"| inability
  able -->|"un- 否定"| unable
  able -->|"en- 使能够"| enable
  able -->|"dis- 使失去功能"| disable
  disable -->|"以 e 结尾，加 -d"| disabled
```

节点只保留两行：单词；词性缩写与核心中文。规则写在连线上，完整解释随节点选择展示。选择 inability 能读到 able→ability→inability 两步，并在图中突出这一路径；不用任意分类框代替规则。全页保留总览、缩放、中文遮挡、键盘选词与退出；本轮聚焦桌面布局和美观，手机专项设计暂缓。

义项须连续。本课 disable 选功能禁用，disabled 选已禁用的功能状态；描述人的“有残疾的”义放说明区区分。ability 使用 abil- + -ity 的拼写对照，不写成 able 直接加 -ity。现代词形对应和历史借词路线分别说明，箭头不是历史时间线。rehabilitate 仅在历史说明中提及，不作为主树节点；-able 后缀与 possible 族不混进主树。

## 可验证的数据契约

生产数据使用 `diagram.root_word = "able"`，七个 senses/nodes、六条 edges、无 clusters。每条边须是 word_family，并有简明 label 和完整 explanation。模型拒绝缺少父节点、重复父节点、不可达词、循环和没有解释的关系。词根图显示的是结构化关系，不接收用户任意 Mermaid 脚本。

```json
{
  "root_word": "able",
  "edges": [{
    "source": "disable",
    "target": "disabled",
    "kind": "word_family",
    "label": "加 -d · 分词/形容词",
    "explanation": "disable 以 e 结尾，加 -d 得 disabled，不再多加一个 e。本课从禁用动作对应到已禁用的功能状态。"
  }]
}
```

这是单条规则示例，不是完整可发布课程。完整节点、义项、例句、练习、来源与六条关系仍须精确匹配；发布使用独立的源稿哈希和版本白名单。

## Claude Code 按固定模板生产

用户最新决定：主维护者先把桌面 able 版本的结构与美观做好，手机暂缓。Claude Code 用于按确定的模板生产内容，不拆成大量零散、宽泛的复核任务；避免重复上下文、长输出和等待。当前不扩充其他词根。

生产任务只读自身 input.json/brief.txt，只写隔离目录的 draft.json、diagram.mmd、review-notes.md。提供已经确定的七词、六条关系、每词单一义项和字段样例；不读取配置、会话或 .env，不改生产源码、数据库、Git、服务或认证/模型设置。主维护者最后统一审阅与发布。

> 按输入的 able 模板生产内容，不改变七词清单、起点或六条关系。逐词输出 word、pos、definition_zh、definition_en、原创短双语例句、memory、caution、英文填空 prompt 与 answer。保持 disable/disabled 的功能状态语境。每词一条记忆线索，句子简短具体，不生成长篇教研报告。所有 source_candidates 为 url+verified=false；词源没有核对则不添加。顶层 status=draft/published=false。diagram.mmd 使用给定规则与两行词卡，不重新分组、不加其他词根。先写 JSON，再写图与不超过200字的待核对说明。不要输出推理。

当前桌面模板必须先验收；本段是生产约定，不代表已启动下一批课程。已完成/取消的复核任务如实存档，不把进程完成状态冒充内容合格。

## 准入与收尾

逐项核对七个义项、六条解释、原创例句与练习、词源依据和记忆边界；更新内容必须建立新版本，不覆盖已发布数据。先检查结构与本地渲染，再来源核对和生产构建、备份/部署、显式发布，最后运行浏览器。API 与浏览器测试须包含拒绝堆词结构、节点/边精确对应、逐层路径、两行卡片、语义连续和桌面全页/键盘。历史失败记录保留，不提高原超时来掩盖问题。

低内存服务器按序构建、变更服务、运行浏览器；必要时待本项目 Claude 任务结束，保留其他进程。最后完成审计、来源/截图哈希、交接、本地提交。当前模板完成后结束，不自动转去其他词根。
