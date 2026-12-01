# QFastTransmission

[English](README.md)

QFastTransmission 是用于交互控制的 Rust 传输内核。以“移动后点击”为例，发送端把点击和它依赖的累计位移放在同一帧里。即使先前的移动包丢失，接收端仍能先补齐位移，再执行点击。同一租约内重试这个动作，只会触发一次或零次动作回调。

内核使用固定容量存储，支持 `no_std`，不分配堆内存，无运行时依赖。当前版本为 **0.2.0**，使用 **QFT2** 协议。

## 构建

需要 Rust 1.81 或更新版本。在项目目录运行 `cargo build --release --locked` 构建内核。

应用可以在 Cargo.toml 中引用相邻的源码目录。

```toml
[dependencies]
qfast-transmission = { path = "../QFastTransmission", version = "=0.2.0" }
```

## 接入应用

- **输入**：用 `offer_at` 提交可相加的位移。定位和动作都还在本地排队时，用 `queue_step_at` 一起提交，保留各自的捕获时间。绘图笔迹等依赖中间轨迹的数据应单独保存。
- **执行**：实现 `Executor`，按顺序应用位移和动作，并在租约关闭时释放按住的按钮等资源。宿主负责连接认证、操作授权、拥塞控制和定时唤醒。
- **确认**：收到匹配的 `Committed(id)` 后再提交依赖它的下一步。`NotExecuted(id)` 表示动作回调没有执行，此前的位移可能已生效。`Uncertain(id)` 表示结果无法确定，自动重发可能重复操作。

[适配器接入](docs/INTEGRATION.md) · [事件循环](docs/APPLICATION.md) · [协议字段](docs/PROTOCOL.md) · [算法设计](docs/DESIGN.md)

[MIT 许可证](LICENSE) · [安全说明](SECURITY.md)
