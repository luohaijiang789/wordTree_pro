# 第 1 步设计交付

打开 [index.html](index.html) 进入设计评审板。可直接在浏览器打开本地文件，无需安装框架或启动后端；浏览器中实际验证过本地文件方式。

如果需要 HTTP 访问，也可在仓库根目录运行现有 `npm run dev`，打开 `http://127.0.0.1:5173/design/step-01/`。这仍是设计评审板，不是正式产品。

## 文件

- `screens/D01…D07`：7 张桌面关键页面，1440×960。
- `screens/M01…M08`：8 张手机关键页面，390×844。
- [学习流程](screens/F01-learning-flow.svg)。
- [三类课程样板](screens/T01-course-templates.svg)。
- [五类分组布局](screens/T02-group-layouts.svg)。
- [设计 tokens](design-tokens.json) 和 [清单](manifest.json)。
- [桌面/手机预览](preview.png) 与若干原尺寸 PNG，便于在聊天中查看。
- [验收记录](validation.md)、[浏览器结果](browser-check.json) 和最终来源哈希 `source-hashes.json`。

SVG 是可编辑源稿，PNG 是本阶段浏览器导出的预览。设计板上的页面选择按钮只切换画稿；图内控件均为静态图形，没有账号、真实学习记录或排程。所有数字为演示，三类课程样例均待教学审核。

## 重建

使用标准库运行：

```sh
python3 design/step-01/build_design.py
```

这只生成 SVG、tokens 和清单，不安装前端、不运行生产服务。修改后需重新检查排版并更新 PNG、验收记录与哈希，不能把旧预览当作最新稿。

产品依据：[正式规范](../../docs/product-spec.md)、[功能矩阵](../../docs/feature-matrix.md)、[关键决策](../../docs/design-decisions.md)。下一任务见 [交接记录](../../docs/checkpoint.md)。
