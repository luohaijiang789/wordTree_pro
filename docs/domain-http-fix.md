# HTTP 域名绑定修复

日期：2026-11-25。第 3 步后的部署维护，不启动第 4 步。

问题：用户访问 http://lhj.bbroot.com/ 看到的并非 WordTree。实际解析只有 IPv4 47.254.85.14，DNS 正确；Apache 原 WordTree vhost 只匹配 IP/localhost，域名 Host 落到默认站点，响应标题为 Apache2 Ubuntu Default Page: It works。

处理：WordTree ServerName 改为 lhj.bbroot.com，ServerAlias 保留 47.254.85.14 和本机入口。模板支持额外别名，安装脚本新增可重复 --alias 并逐个验证，避免重装时丢失旧入口。执行：

```sh
.venv/bin/python scripts/install_http_proxy.py --host lhj.bbroot.com --alias 47.254.85.14
E2E_BASE_URL=http://lhj.bbroot.com npm run test:e2e
```

实际验收：Apache configtest 通过并 reload；域名首页跳至 /today，正文包含当前 WordTree 今日页；同源 readiness 为数据库/迁移正常。域名下 4 项浏览器测试通过，覆盖词表搜索分页、五入口/三方向/404、手机布局及本地草稿审阅。IP 别名同时保留并检查。源码审计和暂存区检查执行后创建本地 Git 提交。

HTTPS 探测返回 TLS 握手失败，当前只完成用户所给 HTTP 地址。未配置域名证书、强制 HTTPS 或改动既有 443 服务；原 Apache 默认站点和本机 8080 继续保留。没有修改学习业务、数据库、依赖或静态设计稿，不需要重新构建 Next。
