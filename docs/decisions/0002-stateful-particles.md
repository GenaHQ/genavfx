# 0002 · Stateful particles for gameplay

Accepted. [Decision 0001](0001-analytic-playback.md) keeps Studio effects free of history so that they can be scrubbed, and leaves gameplay effects to a separate stateful path. `genavfx_core::particles` is that path.

A game changes the conditions while an effect plays: a room turns and with it gravity, a character drags its trail around a corner, a pickup ends a looping sparkle. A closed form cannot express that without knowing the future. The stage therefore steps pooled particles in Rust and replays exactly for the same calls, seeds and time steps, which tests check.

The document format, the streams and the TypeScript API are new and separate. Nothing changes for effect documents, compositions or their packets. Scrubbing and sprite-sheet export remain with the analytic path.

Collision with a scene and sub-emitters are left out until a game needs more than playing a second effect at a contact it already knows. One ball as ground is the exception: leaves and drops on a small planet land in places that no game event announces.
