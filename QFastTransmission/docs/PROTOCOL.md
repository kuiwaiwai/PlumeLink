# QFT2 实验线格式

QFastTransmission 0.2.0 使用 QFT2。对端须在认证连接上协商版本与配置，遇到未知版本应报告不兼容。

## 固定 64 字节，小端序

| 偏移 | 宽度 | 字段 |
|---:|---:|---|
| 0 | 4 | ASCII `QFT2` |
| 4 | 1 | kind |
| 5 | 3 | reserved = 0 |
| 8 | 8 | session u64，非零 |
| 16 | 4 | lease u32，非零 |
| 20 | 4 | version u32 |
| 24 | 4 | action_id / last_action u32 |
| 28 | 4 | total.x i32 |
| 32 | 4 | total.y i32 |
| 36 | 4 | total.z i32 |
| 40 | 2 | action.code u16 |
| 42 | 2 | grant.ttl_ms u16 |
| 44 | 4 | action.argument i32 |
| 48 | 4 | attempt serial u32 |
| 52 | 4 | status u32 |
| 56 | 4 | receiver queue_us u32 |
| 60 | 4 | reserved = 0 |

所有保留/与当前 kind 无关的字段必须为零。decode 先验证长度、magic、字段与范围，再规范化重编码比较；拒绝截断、附加字节、未知 kind/status 和非规范字段。Rust 内存结构不是 wire，禁止直接转存内存或假定布局。

| kind | 名称 | 有效载荷 |
|---:|---|---|
| 1 | Grant | ttl_ms，20–60,000 ms（含两端）；初始 serial=0，续租回显请求 serial |
| 2 | Checkpoint | version>0，total 各轴绝对值≤2²⁸ |
| 3 | Action | id>0，version，total，code，argument |
| 4 | Cancel | 无额外载荷 |
| 5 | Renew | version、last_action、total.x/y/z |
| 6 | Ack | version、action_id、status、queue_us；回显请求 serial |
| 7 | CancelAction | id>0、version、total、code、argument；只关闭并查询，绝不执行 |

ACK status：0 Applied、1 Committed、2 Cancelled、3 Expired、4 Stale、5 Conflict、6 ExecutionUncertain、7 Rejected。操作 version=0 合法，但 total 必须与接收端当前原点一致才能执行。codec 只做消息规范验证，业务允许的 code/argument 必须由适配器验证。

## 身份与顺序

`session` 绑定一个新的双向认证关联，由适配器保证不与旧关联混用；它不是密码学凭证。`lease` 在该关联内严格递增；`serial` 标识发送尝试，同一操作重试使用新 serial、同一 id。`id` 是同一租约内单调操作 ID。所有计数达到上限即报错，不回绕。

接收端仅对最近操作缓存完整终态，并保留最高 ID；发送端只允许一个未确认操作，因此无需无限去重表。旧租约通常拒绝；只有重复续租和未激活新租约时的上一租约取消有明确定义的例外，见[算法设计](DESIGN.md)。

## 时间、错误和 ACK

wire 没有发送时钟时间戳。lease 的截止检查只用接收端单调时钟。`queue_us` 是接收端观测到的应用排队时长，不包括任意推断的网络排队。客户端只从仍有发送时间记录的 serial 更新 RTT；已退休但属于当前操作已发送范围的 serial 仍能确认该操作。无法关联的 ACK 不确认状态。状态/版本与原请求矛盾会被拒绝。

Grant 必须经认证并关联原始请求。初始 Receiver 应在请求后创建；不要把很早创建的 Receiver.grant() 当作新铸造的租约发出。相同租约的重复 grant 不重置 Sender。

续租 Grant 可匹配当前握手已经发出的连续 serial 范围，即使原 RTT 槽已退休。仍需精确匹配下一个 lease 和 TTL，且不得越过原发送端截止；未知/未发送 serial、旧一轮范围和关闭后的 grant 不能激活会话。

API 中 `Error::Busy/Capacity` 要求调用方背压或明确拒绝输入；`Range` 不能悄悄钳制；`Expired/Unconfirmed` 不代表动作一定没发生；`ClockReversed` 要求关闭适配器会话并修复时钟来源。`Outcome::Uncertain(id)` 必须保留原操作身份供产品提示/对账，不能自动发一个新 ID 重做。

捕获时间、历史压缩和定时提示都由发送端本地处理。`InvalidTimestamp` 表示输入捕获时间在未来、早于当前租约接收时刻或早于之前成功接纳的输入。`compact_history` 为本地存储策略，不需对端协商；两端仍需协商执行器语义和租约配置。

64 字节不含 UDP/IP、QUIC/DTLS 开销、认证 tag 或连接握手。此格式自身无校验真实性、无加密、无重放保护密钥、无路径验证、无分片能力。生产必须承载于已认证且受拥塞控制的通道，并在外层限制每连接资源。

## CancelAction 回执

请求与原 Action 的 id、version、total、code、argument 必须一致。只接受同一 session/lease。接收端先关闭并成功 release，然后回显查询 serial 和 action_id：Committed 表示该动作已完成；Cancelled 表示其动作回调未被调用且不会再被该租约调用；ExecutionUncertain 表示部分失败或证据不足；Conflict 表示请求与缓存不同。普通 Cancel 的 Cancelled 回执 action_id=0，不提供动作未执行证明。

在关闭后的观察窗口中，原动作的 Committed 回执和 CancelAction 的 Committed 均可确认成功；只有 CancelAction 的 Cancelled 才可证明已发送动作未执行。Committed 的前缀版本必须精确匹配。未知 serial、错误 action_id 或不匹配租约不能改变结果。

本地配置 `confirmation_grace_ms` 默认为 250 ms，允许 0–10,000 ms。它控制关闭后的结果观察时间。对已发出但仍无确凿回执的动作，观察期结束后报告 `Outcome::Uncertain`。
