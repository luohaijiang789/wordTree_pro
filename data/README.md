# 本地词汇底座

## 数据来源

| source_id | 上游 | 固定提交 | 许可 |
| --- | --- | --- | --- |
| ecdict | https://github.com/skywind3000/ECDICT | `39cfb9672c0906b63569e0453c2e6abfb9ab182a` | MIT |
| cs-glossary | https://github.com/CompPsyUnion/translate-skill | `88128882f47e89125303de497165cda7d99e2423` | MIT |

保留 [ECDICT 许可](licenses/ecdict-LICENSE.txt) 与 [计算机术语表许可](licenses/cs-glossary-LICENSE.txt)。每次下载都使用提交地址，不追随可变化的分支。完整下载 URL、SHA-256 与大小保存在 [sources.lock.json](sources.lock.json)。导入器只读取 CSV，不运行上游脚本。

ECDICT 原始快照有 770,611 行。本项目只生成雅思与托福两个标签子集。计算机词表按 `Chinese, English` 两列处理，跳过表头。

## 归一化与边界

`NFKC + strip + casefold` 作为词形键。保留原始显示词形，不做词干化、不把单词与短语拆合、不自动把不同义项合并。每个集合的同词形冲突采用稳定的“首行保留”策略，并统计重复及释义冲突；这次导入未出现集合内部重复。跨词库共用词形并不意味着专业义项相同。

数据质量结果：

| 集合 | 数量 | 缺中文释义 | 缺音标 |
| --- | ---: | ---: | ---: |
| ielts | 5,040 | 0 | 246 |
| toefl | 6,974 | 0 | 109 |
| cs | 51 | 0 | 51 |

上游自带释义不等于已经过本项目教学审核。所有导入条目的 `review_status` 都是 `imported`。缺失字段保留空值。当前未对上游每个义项、词性、音标的准确性做人工审核；未提供内容质量通过率。

## 记录格式

```json
{
  "id": "algorithmic complexity",
  "word": "Algorithmic Complexity",
  "translation": "算法复杂度",
  "phonetic": "",
  "definition": "",
  "pos": "",
  "tags": ["cs"],
  "source_id": "cs-glossary",
  "review_status": "imported",
  "visuals": [],
  "relations": []
}
```

SQLite 表 `entries` 以 `(course, word_key)` 为联合主键，`payload` 保存完整 JSON，便于下一阶段接 API。JSON 用于本地原型搜索；生产环境改用数据库索引和服务端分页，避免整包下载。

后续扩展需引入 `sense_id`，把图片、例句和关系绑定到**义项**。例如计算机领域的 `port` 应绑定“端口”，不能默认展示“港口”。`relations` 需显式区分共同词根、构词、同义、反义、场景、过程等关系，记录证据及审核人。

## 重现

运行 `python3 scripts/import_vocabulary.py` 下载与导入；已有快照时运行 `python3 scripts/import_vocabulary.py --offline`，不访问网络。锁文件存在时逐项校验来源文件与许可的 SHA-256，不匹配则停止。

原始大文件与生成结果不进 Git。提交锁文件、导入脚本、许可与目录摘要即可复现；运行导入器会生成 SQLite、词库 JSON 与 `quality.json`。首次导入中断留下 `.part` 文件时重新运行会覆盖临时文件，成功下载后才替换正式快照。
