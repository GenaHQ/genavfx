# Local baseline

Windows x64, Bun 1.4.4, Rust 1.100.1 release wasm32-unknown-unknown, one Ember Arc instance at 600 particles, 64,800 bytes per frame. Run `bun tools/benchmark/runtime.ts` after Wasm build. After 100 warmups per operation one run averaged 85.328 µs per simulation update including packet generation over 2,000 steps and 0.136 µs per borrowed view over 100,000 reads. Excludes rendering. Timings depend on the machine.

Integration tests cycle 32 instances per batch. After two warmup batches, Wasm linear memory byte length stayed constant over 20 batches. This checks allocator reuse only. GPU and browser heap soak tests are pending.
