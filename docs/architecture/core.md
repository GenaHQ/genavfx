# Core

Effect::parse is the version 1.0 gate. Unknown versions fail closed. Future migrations should dispatch by source version before validating against the target schema. There is no older supported format. Documents have a 16 KiB UTF-8 limit. Each defines one procedural shape with embedded motion and material behavior.

World owns up to 256 validated definitions and 256 pooled instances. Compilation currently validates and stores a typed definition. Spawning shares it through copy-on-write ownership, so releasing the definition does not invalidate playback. Stopped and completed instances retain their handles until destroyed. Update with zero seconds after changes for an immediate redraw. Seek samples all running instances. Dispose the runtime after releasing preview resources.
