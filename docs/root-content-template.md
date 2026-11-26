# 横向树内容生产模板 v3

用户最终决定：固定通用横向节点树，新增课程只增加数据。able 独立词与 -able 后缀在一棵树里，通过规则节点区分用法，不拆学习入口。结构与完整字段示例见 [通用模板架构](root-template-architecture.md)。

## 作者只准备数据

1. 选择一个学习核心，确定词单、单一义项和真实关系。可以用规则节点分支，不能用任意分区堆词。
2. 参照 `data/editorial/learning-v9.json` 的课程字段：act 是单词起点，re-/bio- 是非单词起点，able 是多层规则与单词混合树。所有主题共用同一套界面。
3. 填写 `diagram.tree.root_id / nodes / edges`；单词节点只引用 word，词性、中文、例句等放在 senses，详情注释放在 teaching，不在树里重复定义。保留与义项一一对应的 diagram.nodes 作为现有通用课程索引；新版树的 diagram.edges 为空，不再混用旧布局关系。
4. 节点固定两行；边的 label 简短，完整规则写 explanation。basis 区分组织分支、现代形式、历史关联；历史关联附 HTTPS evidence。记忆联想与词源分开。
5. 运行 `.venv/bin/python scripts/validate_learning.py data/editorial/learning-v9.json` 验证格式。这个命令不访问数据库、不发布；结构通过不等于内容真实或审核通过。

## Claude Code 生产提示词

> 仅根据 input.json 中的固定词单和关系生产课程 JSON。输出 status=draft / published=false；不要改词单或增加词根。每词一条义项，含 word、pos、definition_zh、definition_en、原创双语短例句、填空 prompt、answer。teaching 提供 memory 与 caution，不编造音标、音节或词源。tree 节点为 root/rule/word；word 节点只引用单词；规则节点填写 title/meaning。每条边含 source、target、label、explanation、basis；不是历史时间线。来源候选均标 verified=false，未访问不得宣称核对。只写指定隔离目录，不改生产代码、数据库、服务、Git、认证或模型。先写 JSON，再写与节点/边一致的 Mermaid 草图和不超过150字的待核对说明，不输出长篇教研报告。

同一个词形可因用法形成多个规则分支，但课程目录只保留一个学习核心；例如 able 的能力词族和后缀用法放在一棵树中。同一词源不是硬性入课条件；关系和边界必须说清。possible 不因中文近义而塞入 able。

## 审校与发布

主维护者逐词核对义项、例句、练习，逐边核对构词与词源，检查错误词基/变形规则和假关联。able→ability 比较 abil- + -ity；disable→disabled 末尾只加 d。-able 后缀和独立词 able 的历史差异写在分支说明里。

维护独立版本、来源清单、精确哈希和审核记录；不覆盖已发布版本。使用现有发布脚本显式发布审核后的 bundle/review。新增课程无需修改树组件或 CSS；若发现模板不足，先修订通用契约，不写某个词根专用补丁。

第5.7阶段的五棵树模板已验收。用户最新分工：用户自己的Claude Code生产词根词缀数据，维护者负责通用架构、界面、接入和审核发布，不启动内容代写。独立包字段、路径、机器schema及dry-run流程以 [root-package-handoff.md](root-package-handoff.md) 为当前接入约定；单词卡仍只显示两行。账号不做，手机专项暂缓。
