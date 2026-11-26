# Codex 额度暂停与继续

2026-11-25 用户明确要求：继续开发到五小时额度剩余约 5%，随后 sleep 到重置时间，再自动继续。此授权只延续当前学习内容任务，不扩展到账户、其他项目或新代理。

## 当前实测与机制

本机 Codex CLI / 后台版本为 0.172.0。使用独立的只读 app-server stdio 连接调用 account/rateLimits/read 成功；默认 daemon proxy 此次未取得响应，因此不用它读取额度。协议字段依据 [官方 App Server 文档](https://learn.chatgpt.com/docs/app-server#6-rate-limits-chatgpt)。从返回的 300 分钟窗口识别五小时额度，不根据运行时长估算。

2026-11-25 22:54（北京时间）实测剩余 31%，重置时间为 **2026-11-26 01:32:03 +08:00**；周额度剩余 52%。这些是当时观察值，后续以实时 status 为准。

scripts/codex_quota.py 只输出白名单内的用量、窗口、重置与限制状态，不读取或打印 auth.json；沿用已有登录。status 不创建模型任务。执行 work 时每个内容子步骤和测试/提交后读取一次额度，长子步骤中也应检查。约 10% 时不再开大任务，先把当前改动测试、审计和提交；剩余约 5% 时 arm。

arm 只允许真实用量达到 95% 后启用，验证目标为明确的当前会话 UUID，不使用 --last。所有运行状态只在忽略 Git 的权限 600 .runtime/quota 中；Git 不保存会话 ID、认证文件或运行状态。

等待器在 systemd 的 wordtree-quota-wake 服务中运行，使用不超过 60 秒的 sleep 切片，不调用模型。等到相关已接近用尽窗口的重置时间加 30 秒缓冲后，重新读取真实额度；五小时或周额度仍不足就继续等待。出现未知限制/支出限制时不盲目启动任务；读取失败有限重试，无法确认则停止并保留状态。

恢复时使用本机已有的 `codex queue --thread <原会话> --message <续作指令> --resume`。不会创建新线程或并行代理；沿用原线程模型。它只是请求恢复：CLI 即使恢复失败也可能返回 0，所以脚本检查告警并记录 needs_attention，不把“成功排队”说成“模型已经继续”。排队前先落盘 dispatching，超时或异常不自动重试排队，避免重复续作。

## 运维命令

读取当前额度：

```sh
python3 scripts/codex_quota.py status
```

接近 5% 并已完成提交/交接后，在当前 Codex 会话环境运行：

```sh
python3 scripts/codex_quota.py arm
sudo -n systemctl start wordtree-quota-wake
python3 scripts/codex_quota.py state
```

随后结束当前模型回合，交由服务器 sleep；重置后的续作提示会要求先读额度、交接和 Git，再继续当前内容子阶段。不要在额度充足时伪造状态或提前 sleep。每次休息前重新读取，不能一直沿用上次的重置时间。

取消等待：

```sh
sudo -n systemctl stop wordtree-quota-wake
python3 scripts/codex_quota.py cancel
```

必须先停止服务再取消，避免状态与排队并发。已经发送的续作消息不能靠改本地 JSON 撤回；需在 Codex 会话处理。

服务模板为 infra/systemd/wordtree-quota-wake.service。安装时替换 @USER@、@ROOT@、@HOME@、@CODEXDIR@，验证后 install 到 /etc/systemd/system/wordtree-quota-wake.service，再 daemon-reload。@CODEXDIR@ 为 `command -v codex` 所在目录，不误用只含 /usr/bin 的服务 PATH。服务不会启用开机自启或重启网页/API，也不修改 80/443。当前已安装，额度尚充足，未启动等待服务。

## 验收与限制

- 标准库维护测试 10 项通过：窗口解析、阈值、周额度、未知限制、私有/不重复 arm、到时重新读取、短 sleep、取消、恢复告警和不确定排队不重试。没有使用真实排队动作来伪装集成测试。
- 真实只读 RPC 与 systemd 环境额度探针成功。第一次探针缺少 Codex 所在 PATH，已修正服务模板及安装配置后复验。
- systemd-analyze verify 通过；当前网页/API未变更，沿用上一阶段的业务测试，本次不重复跑浏览器。
- 真正的“重置后模型继续”只能在实际重置后验证；当前不标记为已完成唤醒。依赖机器持续运行、登录有效、Codex daemon 可用、额度恢复。服务当前非开机自启，服务器重启后需要人工检查等待状态并重启服务。
- 用户取消、改变任务或要求停止时优先服从，停止等待服务并更新私有 policy；不因自动续作提示忽略新的用户指令。额度显示存在延迟，不保证精确停在 5.00%。

## 2026-11-26 实际恢复观察

等待器已在北京时间 01:32:34 重新读取到五小时额度 100%，执行过一次原线程续作请求；私有状态为 dispatch_needs_attention。新的续作回合开始执行时为北京时间 08:49，亦实读额度 100%。因此可确认等待/重读执行过、续作消息现已到达，但不能证明模型于 01:32 准时自动启动；告警原因未在本阶段确认，保留状态而不伪造成功或重复排队。此前“已安装但未启动”是首次配置时的历史状态。
