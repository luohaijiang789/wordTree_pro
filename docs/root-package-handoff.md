# 给 Claude Code 数据生产者的接入约定

本阶段分工：用户的Claude Code负责词条与词根数据，项目维护者负责通用界面、校验和发布。不需要为新增词根改前端或数据库。

## 包结构

新包路径：`data/editorial/roots/<collection>/<slug>.v<N>.json`。一个词族一包，沿用现有schema_version=1，顶层字段为schema_version、author、license、review_status、groups。review_status始终为draft；没有published=true字段。机器契约：[editorial-package.schema.json](../data/schemas/editorial-package.schema.json)。

可参考learning-v9.json中的任一完整group，但不要把旧14主题整体复制进新文件，也不要改历史大包。每包groups通常只有一个课程；单课最多40词，树最多64节点/63边。新词根使用diagram.tree；**省略layout或设null**，不要为port/spect等创造旧layout枚举值，不需要新增专用渲染器。

单词内容仅在senses与teaching里定义；tree的word节点只引用word，规则节点填写title/meaning，边说明规则。diagram.nodes继续作为现有课程索引，与senses逐词对应；新版diagram.edges为空，不混用旧clusters/root_word。树必须单根、单父、可达，每个规则节点通向真实词条。

提供每词单一义项、完整词性、中英文释义、原创双语例句、英文填空prompt、answer、rubric、HTTPS evidence；teaching给memory/caution、音标及记音来源、可还原拼写的音节与适用parts。音标和音节不进入图卡。不能编造历史词源；historical边和origin_note必须有来源。新义项按语义选择domain/sense_key，已有不可变义项/版本不覆盖；发生冲突应核对语义或升版本，不能删除旧数据。

## 生产者校验，不连接数据库

```sh
.venv/bin/python scripts/validate_learning.py data/editorial/roots/ielts/port-family.v1.json
```

JSON Schema只描述字段；图结构、引用、音节/构词拼写还原仍以上述Python校验为准。可提交候选来源说明，但**不要自行生成已审核review回执**，不要更改服务、数据库、模型/认证配置。

## 维护者审核后接入

审核回执与包相邻，例如 `port-family.v1.review.json`。回执绑定bundle_sha256与精确group_keys，包含project-source-check方法、真实reviewer_ref、六项通过检查及覆盖包中全部来源的source_urls。结构通过/模型完成不代表内容合格；主维护者核对释义、例句、来源、许可与图示后才创建正式回执。

先验证整批，不发布、不读取数据库凭证：

```sh
.venv/bin/python scripts/publish_learning.py --directory data/editorial/roots --dry-run
```

生成中的未完成数据建议留在隔离草稿目录；目录批处理遇到任何缺失回执都会拒绝整批。也可只明确选择已经完成审核的文件，不需要等其他草稿完成。

目录模式只发现`.v<N>.json`文件，忽略schema、清单、review和其他说明文件。如果同课多个版本同时被选择，会拒绝并要求明确选择，避免误发布旧版。也可重复指定包；review默认按相邻文件推导：

```sh
.venv/bin/python scripts/publish_learning.py --bundle data/editorial/roots/ielts/port-family.v1.json --bundle data/editorial/roots/ielts/spect-family.v1.json --dry-run
```

最终发布时去掉dry-run，并用`--output`明确指定本批验收目录。所有包先校验，在一个数据库事务中写入；任一包校验/数据库写入失败，整批不发布。提交后的统计维护与报告写入属于收尾，不声称它们可撤销已提交内容。默认报告进入忽略Git的`.runtime/publications/<UTC>/`，不覆盖历史验收。

旧单包命令仍支持一个`--bundle`、一个`--review`和`--output`。无参数时仍选历史v9包，但默认报告也进入私有运行目录。本阶段没有新课程发布；生产者可独立准备数据，接入只依赖上述契约。
