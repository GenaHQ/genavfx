# Weather and fast projectiles

Rain, snow, dust and leaves around a camera, lightning, and the air around a projectile in slow motion. All of it needs only Three.js. Try it with `bun run weather` at http://localhost:4300.

## Weather around a camera

```ts
import { WEATHER_LOOKS, WeatherVolume } from "@genavfx/three/weather";

const rain = new WeatherVolume({ look: WEATHER_LOOKS.rain, count: 3000, seed: 7 });
scene.add(rain.object);
rain.wind.set(1.5, 0, 0.4);
rain.setShelters([officeBox]); // nothing falls in here

// Every frame, after the camera moved:
rain.update(seconds, camera, { zoom, pixels: canvas.height });
```

The pieces live in one box around the camera. Each keeps its own place in the world while the box moves over it, so walking and turning look right and a teleport costs nothing. One volume is one draw call, and nothing is simulated on the processor.

| Member | Use |
| --- | --- |
| `look` | One of `WEATHER_LOOKS` (`rain`, `snow`, `dust`, `leaves`), or a copy with other colors, sizes and speeds |
| `amount` | Share of the pieces, 0 to 1. Lower it on slow devices or while a shower ends. 0 costs nothing |
| `wind`, `light` | Change them in place. `light` is multiplied with the colors, because the pieces know no lamps |
| `setShelters` | Up to eight boxes that stay dry |
| `zoom` | Magnification of the camera. The box moves ahead and close pieces fade, so that a scope is not full of blurred lines |
| `pixels` | Height of the picture. Thin lines become fainter instead of thinner than a pixel |

Splashes on the ground are not part of it: draw them in the material of the ground, or play a particle effect where they matter.

## Lightning

```ts
const bolt = new SkyBolt();
scene.add(bolt.object);
bolt.strike(cloud, ground, seed);
bolt.update(seconds);
skyLight.intensity = base + bolt.light * 4; // 0 to 1, with a flicker
```

Offer players an option without flashes, and do not strike more than three times a second.

## Air around a projectile

```ts
import { ProjectileWake } from "@genavfx/three/projectile-wake";

const wake = new ProjectileWake({ radius: 0.02, color: "#ffb648" });
projectile.add(wake.object); // flies along +Z
wake.update(seconds);
```

It is made for cameras that fly beside a projectile. At normal speed a ribbon or a streak from the [skill effects](skill-effects.md) is cheaper and reads better.

## Limits

- Only Three.js is supported.
- Nothing collides. Rain falls through every roof that is not one of the eight boxes of `setShelters`, and these boxes stand straight along the axes.
- With the default size the pieces reach about 15 m. Rain farther away needs fog or a layer in the sky.
- Pieces take no light from lamps, cast no shadows and are not sorted among themselves.
- A `SkyBolt` shows one bolt at a time and has at most 96 pieces, branches included.
- A `ProjectileWake` adds light. It does not bend the picture behind it.
