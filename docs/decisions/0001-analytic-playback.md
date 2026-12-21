# 0001 · Analytic playback

Accepted for the initial runtime. Evaluate particles by seed, index and time in Rust. Scrubbing and lowering budgets therefore require no retained particle history. This design cannot alone support collision history or event-driven sub-emitters. Those need a separate stateful path with replay tests.
