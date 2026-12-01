# QFastTransmission

[简体中文](README.zh-CN.md)

QFastTransmission is a Rust transmission kernel for interactive controls. A click carries the cumulative movement it depends on. If a movement packet is lost, the receiver applies the missing delta before executing the click. Retries of the same action invoke its callback at most once within a live lease.

Version **0.2.0** uses the **QFT2** wire format. The core supports `no_std`, uses fixed-capacity storage, and requires no heap or runtime dependencies.

## Build

Use Rust 1.81 or later and run `cargo build --release --locked` from the project directory.

To use a sibling checkout:

```toml
[dependencies]
qfast-transmission = { path = "../QFastTransmission", version = "=0.2.0" }
```

## Integration

- **Capture.** Submit additive movement with `offer_at`. If movement and its dependent action are both queued locally, submit them together with `queue_step_at`, keeping their original capture times. Store intermediate samples separately for path-sensitive input such as drawing.
- **Execute.** Implement `Executor` to apply movement, perform actions and release held controls when the lease closes. The host handles authentication, authorization, congestion control and timers.
- **Confirm.** Wait for the matching `Committed(id)` before submitting a dependent step. With `NotExecuted(id)`, the action callback did not run, but preceding movement may have been applied. With `Uncertain(id)`, replaying the action can duplicate its effect.

[Adapter contract](docs/INTEGRATION.md) · [Event loop](docs/APPLICATION.md) · [Wire format](docs/PROTOCOL.md) · [Design](docs/DESIGN.md) (in Chinese)

[MIT license](LICENSE) · [Security](SECURITY.md)
