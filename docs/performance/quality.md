# Performance and quality

Studio starts on Ultra. Select Auto in the viewport and scroll the inspector to Performance. The header shows the current global tier. Individual instances may be reduced further by LOD or budgets. Frame percentiles, average FPS and simulation CPU time use the last 120 playback frames. GPU time is the last completed WebGL timer query when available. Pausing retains playback timings. Browser heap measurements can include other allocations. Wasm bytes cover the whole module. GPU bytes estimate geometry buffers only.

## Host integration

Use the [workspace SDK](../../README.md) to create a runtime, preview and instance. In a host animation loop use elapsed wall time for quality feedback and simulation seconds for playback.

```ts
runtime.configure({
  quality: "Auto", targetFPS: 60,
  maxParticles: 10000, maxActiveEffects: 100, maxDrawCalls: 2
})
runtime.setPriority(id, 2)
preview.warmUp()
runtime.setView(preview.getView())

function tick(elapsedMs: number) {
  runtime.recordFrame(elapsedMs)
  runtime.updateRuntime(elapsedMs / 1000)
  preview.render(runtime.getRenderPackets())
}
```

Refresh the view after resizing or moving the camera. For external engines pass a column-major WebGL projection times view matrix as Float32Array, camera position x, y, z and physical viewport height. Calling setView() with no argument disables frustum checks and both LOD rules. This is the default for capture and headless SDK clients. It keeps authored values unchanged unless a policy is selected.

## Limits and priorities

- Up to 256 definitions and 256 live instance handles. Destroyed slots return to a per-world free list. Handles increase monotonically. Instances share an immutable compiled definition until an edit triggers copy-on-write. Stopped instances keep their slots.
- maxActiveEffects limits how many visible instances generate packets per frame. Its range is 1–256. maxParticles caps generated particles at 0–512,000. Defaults are the upper limits. A draw budget of one retains all admitted strip geometry and disables particles. Two draws suffice for all current Three.js effects. The draw budget covers the effect batches only.
- Priorities 1–7 mean local critical, enemy attack, indicator, nearby, distant combat, ambient and decorative. The default is 4. Lower numbers are processed first, then older handles. The first three levels bypass distance and screen reduction, reserve instance capacity even when stopped and retain geometry under particle pressure. A conflicting priority or cap throws. Offscreen instances and those skipped by the budget advance their clocks.
- Runtime.getPerformance() reports active, culled, skipped and reduced for the last update. Pooled slots are currently free. Reused counts successful slot reuses over the world lifetime.

## Tuning

The shared conservative 7 m bounding sphere covers the current thirty shapes. Review it when extending procedural paths or scattering. A 5 m motif estimates the projected diameter. The most restrictive tier wins.

| Tier | Distance | Projected diameter | Particle fraction | Trail subdivisions |
|---|---|---|---|---|
| Ultra | ≤20 m | ≥160 px | 100% | Full |
| High | >20 m | <160 px | 75% | Full |
| Medium | >40 m | <80 px | 45% | Half |
| Low | >80 m | <32 px | 20% | Quarter |

Auto starts on Ultra. Exponential smoothing weights the latest frame at 10%. More than 118% of the target frame interval for 500 ms lowers quality one level. At or below 104% for 2.5 seconds raises quality one level. Changes have a one-second cooldown. Zero and over-one-second samples are ignored. These thresholds are initial tuning values. A 30 FPS mobile target can be configured separately. Mobile performance has not been measured.

## Resource lifetime

Three.js batches instanced billboards and indexed strips. It retains shader programs and geometries, reusing strip indices when the topology matches. Call preview.trim() after rendering an empty packet stream to release idle buffers. Use dispose() when the context is no longer needed. Native wgpu caches two pipelines, render targets and a growing vertex stream per batch invocation. Each particle now uploads one 40-byte instance instead of six expanded vertices. PixiJS retains its indexed WebGL batch. The CLI and recorder use full authored detail by default.

For straight-alpha PNG sheets use `new AtlasCache(renderer, maxTextureMemoryMB)` from @genavfx/three. Await cache.acquire(blob) to decode and upload on demand. The same Blob shares one texture. Call release() on each lease when done. Idle entries are evicted least-recently-used first. Active leases are pinned and an unsatisfiable request fails. The budget estimates RGBA8 texels without mipmaps, excluding decoded CPU storage and driver overhead. Use trim() to evict all idle entries and dispose() after releasing consumers.

## Measurement

After building Studio, run `bun run benchmark` with local Chrome. Add `--software` to request SwiftShader. Check the actual device in the report. Results are written to test-results/performance/report.md and report.json. The benchmark uses an attached WebGL canvas and requestAnimationFrame, so frame rate includes browser pacing. It records heap after explicit garbage collection at 11 checkpoints, starting after one warm-up cycle. The guard rejects retained growth over 1 MiB, new Wasm pages, geometry or program growth, residual active draws and WebGL errors. It cannot prove absence of leaks in a long session. The screen case scales packet coordinates after simulation to match its narrower projected size.

[Measured Windows run](browser-report.md) · [Machine-readable data](browser-report.json) · [Earlier CPU baseline](baseline.md)

At 100 overlapping effects the [first run](first-run.json) recorded 47.9 FPS on Ultra and 57.1 FPS on Auto at High. The repeat recorded 56.7 FPS on Ultra and 60.0 FPS on Auto while it remained at Ultra throughout measurement. Different warm-up periods, browser pacing and system load affect the results. These observations do not establish a guaranteed speedup. The repeat captures the last rendered quality before feeding the final frame duration back into the controller. The first run also had matching particle counts and tier history.
