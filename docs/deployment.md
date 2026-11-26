# 本服务器部署

用户已追加要求测试走 80 或 443，当前正式测试入口为 **http://lhj.bbroot.com/**（HTTP 80）。Apache 使用独立 wordtree 命名虚拟主机代理到 Next `0.0.0.0:3000`；API `127.0.0.1:8100`，PostgreSQL `127.0.0.1:5432`。原默认站点、127.0.0.1:8080 及现有 443/8000 服务保留。不要将 :3000 当用户测试入口。

## 当前状态与边界

Web 与 API 使用生产模式，由 systemd 管理并启用开机启动。PostgreSQL 16 为系统服务。第 3 步已上线数据库词库元数据与原始词表搜索/分页；本地有 3 组可审核内容草稿，没有已发布课程、登录、个人记录或复习算法。

服务器内网地址 172.17.20.233；公网地址 47.254.85.14。原 3000 公网回连未通，用户要求改 80 后，通过公网 IP 的 HTTP 页面、同源健康 API 与浏览器流程验收；不再把历史 :3000 超时当成当前 :80 状态。UFW inactive，未更改防火墙。命名 vhost 匹配 lhj.bbroot.com、47.254.85.14、localhost、127.0.0.1 和 0.0.0.0；其他 Host 仍由原默认站点处理，所以直接访问内网 IP 可能仍看到 Apache 原站。

## 新机器初始化

要求 Linux/systemd、Node.js 22+、Python 3.12、PostgreSQL 16+ 与本机 PostgreSQL 管理权限。依赖实际锁定版本见 [底座验收](stage-02-audit.md)，本次内容/HTTP 入口验收见 [第 3 步](stage-03-audit.md)，不要执行无条件依赖升级。

```sh
# 系统包只需首次安装；已有服务器无需重装
sudo apt-get install postgresql-16 postgresql-client-16 python3-venv
sudo systemctl start postgresql
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.lock
.venv/bin/python scripts/bootstrap_database.py
npm run db:upgrade
# 已有固定 CSV 时完全离线；若新机器没有快照，先按来源锁运行一次 scripts/import_vocabulary.py
.venv/bin/python scripts/import_catalog.py
.venv/bin/python scripts/render_editorial.py
NODE_OPTIONS=--max-old-space-size=1024 npm run build
.venv/bin/python scripts/deploy.py
# 已有 Apache 及 proxy/proxy_http/headers 模块时安装本项目 vhost
.venv/bin/python scripts/install_http_proxy.py --host lhj.bbroot.com --alias 47.254.85.14
```

全新机器还需 Apache 2.4，并启用 proxy、proxy_http、headers；安装脚本只检查模块，不替换其他站点或自动接管 443。当前服务器已具备这些模块，不重复安装。vhost 模板在 infra/apache/wordtree.conf；安装时先 configtest，再 reload，不重启/停止整个 Apache。移除本项目入口可执行 sudo a2dissite wordtree，再 configtest 和 reload，其他站点保持。

bootstrap 只创建新项目的数据库角色/数据库及权限 600 `.env`，存在配置时直接保留；发现同名角色/库而无配置则停止，避免改密码或覆盖数据。生产环境必须使用实际私密配置，`.env.example` 只是模板。凭证不进 Git、不发浏览器，Web unit 只读取 `.runtime/web.env` 三个非敏感参数。

## 开发、构建与运行

`npm run dev` 同时启动 Web/API，仅用于开发；运行前先停止本项目生产服务以释放 3000/8100。开发完后可重启生产服务。`npm run prototype` 仅在本机 5173 暴露早期原型与设计板供审阅，禁止把仓库根目录作为公网静态目录。

`npm run build` 使用 webpack、单 worker 和 standalone 输出，生成独立 `.runtime/releases/<BUILD_ID>`，不会直接替换正在运行的版本。约 1.6GB 内存服务器使用 1024MB Node 堆上限；worker、对象存储与容器后续按实际功能需要引入。

`scripts/deploy.py` 先迁移，再渲染/安装本项目的两个 systemd unit，原子切换 current 链接，重启并检查同源 readiness、今日页内容、三个已初始化词库，以及三个方向详情的真实搜索组件。检查失败时恢复此前 Web 版本（如存在）；数据库迁移不会自动回退，未来涉及业务数据的迁移需另行备份和兼容设计。

```sh
sudo systemctl status wordtree-web wordtree-api --no-pager
sudo systemctl restart wordtree-api wordtree-web
sudo journalctl -u wordtree-web -u wordtree-api -n 60 --no-pager
curl -fsS http://127.0.0.1/api/v1/health/ready
```

停止：`sudo systemctl stop wordtree-web wordtree-api`；恢复：`sudo systemctl start wordtree-api wordtree-web`。不停止 PostgreSQL 或其他项目。重启后健康检查正常才能算运行恢复。

## 验证与恢复原则

`npm run test:api` 检查 readiness、错误边界与三方向 API。`.venv/bin/python scripts/verify_database.py` 使用随机命名临时数据库验证真实迁移升/降/升及探针，最后删除临时库，绝不降级应用数据库。此命令需要本机 sudo postgres 权限。

`npm run test:e2e` 默认经本机 HTTP 80 检查运行中的生产服务；公网验收使用 `E2E_BASE_URL=http://lhj.bbroot.com E2E_PROOF_DIRECTORY=output/phase-03 npm run test:e2e`。截图只在指定目录时保存，不覆盖历史阶段证据。默认复用本服务器 Chromium 缓存；其他机器可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`，或通过 Playwright 安装对应 Chromium。`E2E_BASE_URL` 可指定验收地址。

维护窗口可执行 `RECOVERY_PROOF_DIRECTORY=output/phase-03 node scripts/verify_recovery.mjs`：短暂停止本项目 API，确认错误页，恢复 API 后点击重新加载并核实页面恢复。此命令会中断词库服务，不包含在默认浏览器测试中；当前用户已经授权本服务器开发部署，首次阶段验收实际执行过。脚本 finally 恢复 API，不操作其他服务。

旧版本路径保存在 `.runtime/previous-release`。只有确认数据库向后兼容后，才可用 `ln -sfn <已核实旧版本路径> .runtime/current` 并重启 wordtree-web。不要把 Web 回滚当作数据库恢复。`.runtime/releases` 暂保留各次构建，不自动删除当前或前一版本；磁盘清理先确认 current 指向。正式账号/业务数据上线前需补充数据库定期备份与恢复演练。

本阶段未配置自有域名、HTTPS 终止、账号或个人数据存储；不调整原有 443 服务。后续开启账号前再完成对应部署验收，不将当前工程预览用于真实敏感账户。

## 迁移、资源与备份

迁移或导入前运行 `.venv/bin/python scripts/backup_database.py`，生成忽略 Git 的 .runtime/backups/*.dump，目录 700、文件 600，数据库密码仅以子进程环境传入。当前备份已生成；恢复前应另建临时库验证并检查版本兼容，勿直接覆盖应用库。

本机仅约 1.6GB RAM。Chrome 与生产服务同机执行时曾出现内存/磁盘压力和 5 秒请求超时；现对本项目 API/Web 设置 MemoryLow 128M/192M 软保护、MemorySwapMax=0（不是增加机器内存或硬性占满 RAM），并在 API 启动时预热 3 个有界数据库连接；Chromium 限制渲染进程并关闭 GPU；不改其他服务和全局内核参数。先完成迁移、导入与重启，再顺序运行浏览器验收。保留原 SQL 3 秒与服务端 HTTP 5 秒超时；不将此环境当完整容量/冷启动性能基准。

域名修复：lhj.bbroot.com 的 DNS 本已指向 47.254.85.14，原配置缺少该 Host，因而落到 Apache 默认欢迎页。现以域名为 ServerName、IP 为额外 ServerAlias，后续安装命令必须保留 --alias 47.254.85.14。HTTP 域名与 IP 均验证；HTTPS 握手目前失败，未修改既有 443 服务。详见 [域名验收](domain-http-fix.md)。

## 内容优先首版发布

当前学习页面无需登录；账号与云同步暂不实现。沿用数据库、服务、80 域名入口，不新增外部账户服务。初次安装先完成旧词库导入，再显式发布经来源核对的教学主题：

```sh
.venv/bin/python scripts/backup_database.py
.venv/bin/python scripts/publish_learning.py
NODE_OPTIONS=--max-old-space-size=1024 npm run build
.venv/bin/python scripts/deploy.py
E2E_BASE_URL=http://lhj.bbroot.com E2E_PROOF_DIRECTORY=output/content-first-01 npm run test:e2e
```

发布脚本默认校验 data/editorial/learning-v3.review.json 与源稿哈希、组版本清单及检查项目（历史版可显式指定 --bundle/--review/--output），事务失败回滚。不要为了让校验通过而自动刷新审核收据；须先核对正文与来源。修改已发布内容须递增相关版本并重新核对，保留历史版本。渲染器样式调整不改变正文版本。当前 release 状态表示项目来源核对，不是独立专家审核。

当前发布报告位于 output/phase-05-02b/publication.json；output/content-first-01 是历史首版报告；运行时真实备份只在忽略 Git 的 .runtime/backups。顺序完成发布/部署后再跑浏览器，不并发改变服务状态。API/词表的原超时边界保留；Mermaid 仅在浏览器延迟加载，不阻塞只读 API。
