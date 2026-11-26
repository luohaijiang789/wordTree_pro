# 词根词缀课程与 Claude Code 生产模板 v1

用户 2026-11-26 要求优先完成词根模块：覆盖有代表性的完整词群、整页导图、两行卡片。当前按一个主题核对与发布，不把大量模型输出直接变成课程。

## 课程结构

每课首先声明唯一的构词核心：一个经核对的词根及其异形、一个词缀，或一个明确词基的现代词族。不同源的同形形式、仅意思接近的词族必须分课，不为数量拼盘。覆盖量随真实词群决定；常见大主题可以逐步扩到 20–40 个有教学价值的词，小词族有 5–8 个也成立，不能硬凑。超过 40 个先分相关子族，不放宽现有模型边界。例外和其他核心只放说明/跨课对照，不混进本课图节点。

图有两层阅读：全页总览看分区，点击分区聚焦可读的词群。每节点严格两行：单词；词性缩写＋核心中文。发音、音节和完整释义放详情。连线必须标明形式对应、前缀/后缀变化或历史关联，不把记忆联想画成真实派生，不把同形词硬连。

able 示例用于检验边界，不照抄成一课：后缀 -able、独立词 able/habil- 能力词族、possible 词族分别成课。独立词 able 与后缀 -able 不同源，rehabilitate 不是现代 re+ability 拼接；possible 的拼写与来源另讲。每课分区只细化同一构词核心，不把不同核心换个分区标题又混进去。

## 交给 Claude 的任务正文

以下内容填入唯一隔离目录内的 brief.txt，另提供 input.json，包含已有词表引用、已发布词与候选顺序。允许多个互不重叠目录的 Claude 任务；使用本机既有模型配置，只开放必要的 Read/Write/Edit，不改全局配置，不读取 .env/会话，不下载重复词表，不操作服务/数据库/Git。

> 只读本任务 input.json/brief.txt，只写 draft.json、diagram.mmd、review-notes.md。先检查 input.words 是否都属于本课唯一核心；不同核心移入 review-notes 的拆课建议，不为凑数收进节点。对合格词按顺序逐词给出独立词性和单一核心义项、原创英中释义/例句、记忆线索、边界、填空回想和参考词。不要扩成无关义项大杂烩。所有 source_candidates 必须 url + verified=false，不能声称已经联网核验。词源没有可靠依据就空白，联想单列。教学音节必须拼接还原单词，不能用音节冒充构词。图卡只要单词与词性中文两行，不放音标/音节。真实关系和例外在 review-notes 标清。顶层 status=draft/published=false，完成不等于发布。不要输出推理。

建议 draft.json 字段：

```json
{
  "status": "draft",
  "published": false,
  "entries": [{
    "word": "washable",
    "pos": "adjective",
    "definition_zh": "可清洗的",
    "definition_en": "Suitable for washing without damage.",
    "example_en": "Choose a washable cover for the chair.",
    "example_zh": "给椅子选一个可清洗的罩子。",
    "memory": "想象罩子取下清洗，再装回椅子。",
    "caution": "washable 描述可清洗，不保证所有清洗方式都适用。",
    "prompt": "The cover can be washed safely. It is ___.",
    "answer": ["washable"],
    "syllables": ["wash", "a", "ble"],
    "source_candidates": [{"url": "https://dictionary.cambridge.org/dictionary/english/washable", "verified": false}]
  }]
}
```

## 主维护者准入检查

1. 核对模型实际输出、工具路径与任务范围；日志私有。逐词核对义项/词性、例句和来源，修订不当措辞，不把旧译法原封照搬。原始词库与许可/版本保持不变。
2. 把候选拆分为真实的能力族、后缀、历史词基、对照/例外。建立精确分区与有标签关系；未核实的关系不发布。每词须有正文、例句、记忆边界与可用回想题。
3. 先隔离渲染和审阅，再转换成 GroupDraft/SenseDraft。已发布正文不可覆盖，递增组版本；词形/义项/原词库归属仍分离。
4. 真正核对后才能生成精确 SHA-256 review 与组版本白名单；不自动把 candidate.verified 改 true。无专家审校时明确 project-source-check。
5. API、生产构建、HTTP 80 全页/分区/窄屏/键盘/退出回归及截图验收，审计、交接、本地 Git 提交。每次只验收当前主题，不把后台数量等同于完成质量。

低内存服务器上，构建/服务变更与浏览器验收优先；后台 Claude 与浏览器争用资源时，维护者记录本项目 PID，临时暂停仍在运行的本项目任务，验收后恢复，不影响无关进程。不得通过放宽业务/测试超时掩盖资源问题。

后台任务结束后由维护者读取状态并接着审阅；它不是自动发布服务。已有 port/spect/编译三组草稿保留，当前优先 able 扩容，不启动它们的正式发布。
