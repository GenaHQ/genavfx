# Kick effects

Twenty-one creatures and other forms for a ball game: they carry a shot, a run, a wall or a goal, or they guard a player. They were made for football and dodgeball with martial arts, but nothing in them knows about rules, players or a pitch.

`bun run kicks` opens them on a small pitch at http://localhost:4301 with a button for each form. [Its table of plays](../../examples/three-kicks/src/plays.ts) shows what a game has to decide: how long an act lasts and where it happens.

![The forms behind the player while they gather, each with its name](../media/kicks-gather.webp)

## Quick start

```ts
import { KickEffects } from "@genavfx/three/kicks"

const kicks = new KickEffects()
scene.add(kicks.object)

// While the match loads
kicks.prepare("blazing-ox")
kicks.warmUp(() => renderer.render(scene, camera))

// Every frame, with the seconds of the game
kicks.begin(seconds)
if (shot) kicks.draw("blazing-ox", { act: "work", t: shot.progress, clock: seconds, at: ball, way, path: shot.path })
renderer.render(scene, camera)
```

The caller owns the clock. A picture derives from its moment alone, so pause, slow motion and replays need nothing special. A form that is not drawn after `begin` is not seen.

`+Y` is up, lengths are meters and `way` is a level unit vector. Do not move, turn or scale `kicks.object`; [`size`](#other-sizes) sets the scale.

## Acts

| Act | `at` | What happens |
|---|---|---|
| `gather` | The feet of the player | The form rises behind the player, over a seal on the ground. Up to `t` 0.46 it stands there for a shot of the face; then it goes into the ball |
| `work` | The ball, the runner or the middle of a wall, web or goal line | The form does what it is there for. Forms that travel need `path`, the place at `s` from 0 to 1 |
| `burst` | Where the work ended | It goes out with a blast |

`t` runs from 0 to 1 in each act. Use about 1.4 seconds to gather and 0.7 to burst.

## Forms

![The forms from the side line while they work: they run and fly with the ball or stand before the goal](../media/kicks-work.webp)

| Name | Work | Needs `path` |
|---|---|---|
| `blazing-ox` | An ox of lava gallops with the ball before its horns | Yes |
| `leaping-carp` | A golden carp leaps in a high arc | Yes |
| `kite-stoop` | A crane kite climbs and dives | Yes |
| `noodle-cyclone` | Noodles, a bowl and chopsticks whirl around a winding ball | Yes |
| `scorpion-sting` | A scorpion runs flat over the ground with its sting ahead | Yes |
| `black-sun` | A dark sun rolls and pulls rocks along | Yes |
| `swallow-flight` | A flock of swallows carries a runner. Hide the runner | Yes |
| `dancing-lion` | A lion of cloth and paper goes in three hops. Hide the runner | Yes |
| `twin-cobras` | Two cobras circle a runner | No |
| `stone-ram` | A ram of rock runs 17 m, and rocks break out beside it | Yes |
| `tile-wall` | A wall of game tiles, 10.4 m wide and 3 m high, falls from the sky and tumbles at the end | No |
| `widows-web` | A web with a radius of 6.5 m, with a crystal spider that walks on it | No |
| `lotus-gate` | A lotus opens over a goal 5.4 m wide | No |
| `umbrella-bloom` | Nine umbrellas spin before the goal | No |
| `kraken-grip` | Seven arms rise out of the goal line | No |
| `great-drum` | A festival drum stands before a player and beats twice a second. Its burst throws the last beat outwards | No |
| `moon-hare` | A crescent 2 m wide skims over the ground at 0.55 m, and jade hares leap along beside it | Yes |
| `sleeping-tiger` | A tiger sleeps curled round a player. Its burst is the leap when somebody wakes it | No |
| `thunder-cage` | With `path` a ball of lightning. Without it a cage of thunder drums with a radius of 2.3 m | For the ball |
| `paper-cranes` | A folded crane carries a ball, with charms and small cranes behind it. Its wings span 1.7 m, so that several can fly side by side | Yes |
| `turtle-dome` | A dome of shell plates with a radius of 1.95 m. It loses plates and cracks with `wear` | No |

## Other sizes

`new KickEffects({ size: 0.75 })` draws every form at three quarters of its size, in the same places: `at` and `path` stay in meters of the game. A game that needs two sizes makes two `KickEffects`.

Three numbers of a moment change single forms while they work:

| Number | Form | Meaning |
|---|---|---|
| `wear` | `turtle-dome` | How much of the guard is used up, from 0 to 1 |
| `breadth` | `tile-wall`, `widows-web` | Share of the full width. The height stays |
| `part` | `twin-cobras` | Draw only cobra 0 or 1. It runs along `path` |

## Cost

- **Shapes:** they are sculpted by code on first use, which takes from 0.05 to 1.2 seconds on a desktop computer. Call `prepare` for the forms of a match while it loads. Shapes are shared by all `KickEffects` of a page.
- **Drawing:** a form stays below 200,000 triangles. Puffs and streaks of all forms share two pools.
- **Phones:** `new KickEffects({ detail: 0.4 })` keeps about 40 % of the triangles of every sculpture, and a form stays below 70,000. From the side line of a pitch the forms look the same down to about 0.12. `detail` cannot change later: make new effects between two matches.
- **Two at once:** `draw` and `prepare` take a `key`. Two forms of the same name in one frame need different keys.
- **Light:** forms have no light source. Add one `PointLight` in the color of the form if the ground should glow.

`dispose()` frees the materials and the copies on the graphics card.
