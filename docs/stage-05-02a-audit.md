# 第 5.2a 子阶段：厨房场景审阅稿

2026-11-25。因额度接近收尾阈值，本子阶段只交付可核查的厨房场景、10 个词条和本地预览；不临时把未完整接入的内容发布。生产网站保持第 5.1 子阶段的 11 个主题、89 条词条。

用户已授权本机 Claude Code 协作，实际任务初始化记录模型为 deepseek-v4.1-flash-1017。协作只写私有 .runtime/claude，主维护者随后审阅并选取原创 KitchenArt SVG；未修改模型/认证设置，原会话日志和原始字典不进 Git。初次大任务没有及时产生文件，终止后改为小范围插画任务，并用私有增量日志确认完成。机场尚未生成，不冒充已完成。

## 交付与核对

- data/editorial/kitchen-draft-v1.json：10 个单义名词，原创中英释义/例句/联想、教学音节、音标、场景位置与证据。manuscript_only/draft 明确标注；此稿不是发布清单，不能直接传给生产发布 CLI。
- design/step-05/kitchen-artwork.tsx 与 kitchen.svg：原创可维护矢量源稿，无外部图片、脚本或事件；10 个物体与标签位置已目视核对。餐具放大用于辨认，比例不是实物尺寸。
- output/phase-05-02a/kitchen-review.html：本地未发布审阅页，支持看图标签跳到词表与展开联想/边界，未部署为公开课程。
- 来源审核发现 ECDICT 的 cupboard 原记音疑似按拼写组合，已按 [Cambridge 英式读音](https://dictionary.cambridge.org/pronunciation/english/cupboard) 修正为 /ˈkʌb.əd/；drawer 选取 [英式一音节参考](https://dictionary.cambridge.org/pronunciation/english/drawer)，并说明 r/连读与其他口音变体。原记音留在 upstream_phonetic 供追溯，没有改原始词典文件。这也说明不能把导入音标直接等同教学审核完成。
- 区分 stove 炉灶（本图指灶头区域，词义可涵盖整套灶具）与 oven 封闭烘烤空间；tap 用英式水龙头义，sink 用洗涤槽名词义；不编造词源。

## 实际验证

源稿渲染检查：10 个不重复拼写、音节重建、音标存在、位置有界、HTTPS 依据、SVG XML 与无外部脚本检查通过。实际本地浏览器检查：10 标签、零相互重叠、标签跳转、无页面脚本错误，390/768/1440 无整页横向溢出；截图已目视检查。PNG 与源稿/渲染器/HTML 的 SHA-256 收据同步保存。

复现顺序：

```sh
node scripts/render_kitchen_svg.mjs
python3 scripts/render_kitchen_draft.py
node scripts/check_kitchen_draft.mjs
python3 scripts/audit_project.py
```

生产代码、数据库和服务未变更，因此沿用第 5.1 的 20 项 API / 8 项浏览器验收，不把本次草稿检查混成生产测试数。许可、敏感信息、暂存范围、体积和来源收据按项目约定检查，并创建本地提交。

## 下一次唯一任务

第 5.2b：在真实额度恢复后，把厨房稿转换成生产版本化教学组，补齐 cloze/参考答案、增加 kitchen layout/原创场景渲染支持、逐词核对发音与语境，再绑定新的项目来源核对收据、显式发布并经 HTTP 80 验收。保持历史版本；厨房完整完成后再准备机场，不跳到账号或第 6 步。不能只把 manuscript_only 改成 false 就发布。
