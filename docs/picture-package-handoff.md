# 数据化图片场景接入

场景是课程数据，不是逐页编写的组件。新课沿用版本化EditorialBundle，diagram.kind=scene、layout省略或null，diagram.image绑定一张本地图片。节点通过word引用senses，x/y为整张原图的百分比；HTML按钮独立覆盖图片，词义、例句和练习不烘焙进图中。

image字段：path必须为/learning/scenes/<版本名>.webp；width/height为实际像素；sha256绑定实际文件；alt描述场景和可选物体；kind标明ai-generated-illustration。JSON结构见data/schemas/picture-package.schema.json。API摘要只返回图片元数据与课程摘要，进入单课才取完整词条。图片保持原比例，缩放同时作用于图和标签。

插图先生成、逐张查看，再根据实际物体选词和定位，不为凑数量标注不存在的物体。无标签碰撞检查与人工查看配合；主维护者核对词义、例句、许可/素材来源后创建精确哈希review。Python校验器在发布前检查实际WebP存在且哈希一致；任一失败不发布。

原始PNG在忽略Git的data/raw/generated-scenes保留，优化WebP进入apps/web/public/learning/scenes。data/assets/generated-scenes-v1.json记录每张图完整提示词、内置生成工具、原图/导出哈希、尺寸及编码方式，不含模型凭证或会话日志。不把AI插图标成实景照片，不以插图刻度或菜单色块提供真实数值。无音标时明确留空；不能编造音节。

已发布课程和资产不原地覆盖。改图或坐标需新建课程版本，改图片文件使用新版本文件名及新哈希；复核后按已有发布工具接入。新增场景不新增专用前端组件、layout枚举或数据库表。原始词库归属与教学主题方向分开，不宣称官方考试必考。
