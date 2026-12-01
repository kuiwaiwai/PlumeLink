# Security and failure model

QFastTransmission is an experimental state-machine core, not a security transport. The wire format contains no encryption, MAC, signature, address validation or key exchange. A session integer is not authentication. Production adapters must authenticate and authorize peers, bind sessions to fresh secure associations, prevent replay across restarts, validate action allowlists and supply congestion-controlled send permission.

## Explicit limits

- At-most-once operation attempts hold within a live receiver lease with serialized calls. There is no persistent deduplication journal. After a crash, obtain a new authenticated session and reconcile uncertain effects; never replay an ambiguous operation under a new ID automatically.
- Sender TTL expiry stops effect retries. A bounded result-only observation window can follow; it does not remotely revoke packets already in flight. Receiver cancellation or lease expiry is the acceptance cutoff. Cached completed replies may still be returned without causing a new effect.
- Receiver expiry requires a working monotonic clock and scheduled polling. Blocking callbacks, process suspension and crashes can delay physical release. Hard realtime release needs an independent host/device mechanism.
- Callbacks must not panic or reenter. An error can represent a partial effect: the core closes the lease and does not retry the operation. `release` must be idempotent and its failures must be monitored.
- Memory is fixed inside the core. The adapter must bound sessions, incoming packet rate, queues and executor costs; authentication alone does not prevent resource exhaustion.
- Coordinates must be additive and scoped to a single authorized owner. Shared devices, acceleration, clipping and path-dependent behavior need an explicit translation/ownership model.
- ACK timing is advisory feedback from an authenticated peer, not a trusted proof of network state. No network fairness or latency guarantee follows from the application pacer.

There has been no independent security audit. Choose lease and TTL values for the host’s input capture and scheduling latency. See [INTEGRATION.md](docs/INTEGRATION.md) before using an adapter.

## Reporting

Use the repository’s private vulnerability reporting channel if available. Otherwise, request a private contact from a maintainer before sending sensitive details. Redact credentials, session identifiers and device addresses from public reports.

## Result reconciliation

CancelAction closes the lease before reporting a cached result; it never executes its embedded action. A negative result means the action callback was not invoked, not that preceding motion was rolled back. Observation accepts only authenticated evidence correlated to emitted attempt ranges and the same operation/lease. It never reopens a closed session or extends the receiver deadline. After the bounded window, unknown outcomes remain uncertain even if a later reply arrives.
