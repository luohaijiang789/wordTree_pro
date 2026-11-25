# 本服务器部署

这是用户明确授权的本机自托管。运行目录 `/home/admin/code/wordTree_pro`；Web 监听 `0.0.0.0:3000`，API `127.0.0.1:8100`，PostgreSQL `127.0.0.1:5432`。现有 80/443/8000 等服务未替换。`0.0.0.0` 是监听地址，浏览器应访问服务器 IP 加 `:3000`。

## 当前状态与边界

Web 与 API 使用生产模式，由 systemd 管理并启用开机启动。PostgreSQL 16 为系统服务。当前只部署工程底座和三类词库介绍，没有登录、个人记录、已发布课程或复习算法。上线的是开发中的应用外壳。

服务器内网地址 `172.17.20.233`；出口公网地址查询为 `47.254.85.14`。本机及内网接口检查通过；服务器回连 `47.254.85.14:3000` 超时，不能据此声称公网端口可达，也不能断定安全组一定是原因。UFW 当前 inactive。实际外网入口需结合服务器公网映射、安全组及客户端访问核实；不擅自改动无关代理或防火墙。

## 新机器初始化

要求 Linux/systemd、Node.js 22+、Python 3.12、PostgreSQL 16+ 与本机 PostgreSQL 管理权限。当前实际锁定版本见 [阶段验收](stage-02-audit.md)，不要执行无条件依赖升级。

```sh
# 系统包只需首次安装；已有服务器无需重装
sudo apt-get install postgresql-16 postgresql-client-16 python3-venv
sudo systemctl start postgresql
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.lock
.venv/bin/python scripts/bootstrap_database.py
npm run db:upgrade
NODE_OPTIONS=--max-old-space-size=1024 npm run build
.venv/bin/python scripts/deploy.py
```

bootstrap 只创建新项目的数据库角色/数据库及权限 600 `.env`，存在配置时直接保留；发现同名角色/库而无配置则停止，避免改密码或覆盖数据。生产环境必须使用实际私密配置，`.env.example` 只是模板。凭证不进 Git、不发浏览器，Web unit 只读取 `.runtime/web.env` 三个非敏感参数。

## 开发、构建与运行

`npm run dev` 同时启动 Web/API，仅用于开发；运行前先停止本项目生产服务以释放 3000/8100。开发完后可重启生产服务。`npm run prototype` 仅在本机 5173 暴露早期原型与设计板供审阅，禁止把仓库根目录作为公网静态目录。

`npm run build` 使用 webpack、单 worker 和 standalone 输出，生成独立 `.runtime/releases/<BUILD_ID>`，不会直接替换正在运行的版本。约 1.6GB 内存服务器使用 1024MB Node 堆上限；worker、对象存储与容器后续按实际功能需要引入。

`scripts/deploy.py` 先迁移，再渲染/安装本项目的两个 systemd unit，原子切换 current 链接，重启并检查同源 readiness 和今日页内容。检查失败时恢复此前 Web 版本（如存在）；数据库迁移不会自动回退，未来涉及业务数据的迁移需另行备份和兼容设计。

```sh
sudo systemctl status wordtree-web wordtree-api --no-pager
sudo systemctl restart wordtree-api wordtree-web
sudo journalctl -u wordtree-web -u wordtree-api -n 60 --no-pager
curl -fsS http://127.0.0.1:3000/api/v1/health/ready
```

停止：`sudo systemctl stop wordtree-web wordtree-api`；恢复：`sudo systemctl start wordtree-api wordtree-web`。不停止 PostgreSQL 或其他项目。重启后健康检查正常才能算运行恢复。

## 验证与恢复原则

`npm run test:api` 检查 readiness、错误边界与三方向 API。`.venv/bin/python scripts/verify_database.py` 使用随机命名临时数据库验证真实迁移升/降/升及探针，最后删除临时库，绝不降级应用数据库。此命令需要本机 sudo postgres 权限。

`npm run test:e2e` 检查已经运行的生产服务。默认复用本服务器 Chromium 缓存；其他机器可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`，或通过 Playwright 安装对应 Chromium。`E2E_BASE_URL` 可指定验收地址。

维护窗口可执行 `node scripts/verify_recovery.mjs`：短暂停止本项目 API，确认错误页，恢复 API 后点击重新加载并核实页面恢复。此命令会中断词库服务，不包含在默认浏览器测试中；当前用户已经授权本服务器开发部署，首次阶段验收实际执行过。脚本 finally 恢复 API，不操作其他服务。

旧版本路径保存在 `.runtime/previous-release`。只有确认数据库向后兼容后，才可用 `ln -sfn <已核实旧版本路径> .runtime/current` 并重启 wordtree-web。不要把 Web 回滚当作数据库恢复。`.runtime/releases` 暂保留各次构建，不自动删除当前或前一版本；磁盘清理先确认 current 指向。正式账号/业务数据上线前需补充数据库定期备份与恢复演练。

本阶段未配置域名、HTTPS 终止、外网安全组、账号或个人数据存储。后续开启账号前再完成对应部署验收，不将当前工程预览用于真实敏感账户。
