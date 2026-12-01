# Contributing

The library supports Rust 1.81 and `no_std` without heap allocation or runtime dependencies. Keep state bounded and document changes to the adapter contract.

Format Rust code with `cargo fmt --all`. Wire changes must define how peers negotiate compatibility. For changes to action handling, describe what the executor can have applied and which outcome the sender can report.
