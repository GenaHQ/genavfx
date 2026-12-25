# Combat showcase

Build from the [workspace](../../README.md) and open `apps/studio/dist/GenaVFX-Combat.html` in Chrome. For development, run `bun run dev` and open http://localhost:4285/combat.

Training, automatic combos and Fight Plans share the same 59 techniques. Choose an attack from the two-column list to test it against a dummy. Low Sweep hits at a height of 0.54 and rises to 1.2 against a shield. Ember Volley converges on the first contact, including a shield interception.

Select **Side** in the top bar to switch to **Cinema**. Each attack has a windup, a moving shot and a contact view that follows shield timing. Select **Cinema** to return to Side. Both views retain manual camera adjustments.

Drag to orbit the scene through 360°, right-drag to pan and scroll to zoom. On a touch screen, drag with one finger or pinch and pan with two. The camera stays interactive while paused.

- Scrub Crescent Cleave, Piercing Thrust or Meteor Hammer through release and travel. The trail joins hand and weapon tip samples taken every 10 ms from the posed rig.
- Change Origin and local X, Y and Z offsets to move the charge and projectile launch. Weapon overrides change the displayed rig. Melee contact timing stays authored.
- Compare Frost Needle or Static Fang with Shield off and on. The projectile path ends on the shield plane at x = 1.32 before reaching the dummy.
- Select three targets and Solar Furnace. The arcing attack lands on the ground and produces three contacts. Enabling Shield intercepts it and suppresses the ground burst.
- Change playback speed to inspect the seven phases. Hit stop pauses for 75 ms at contact. Markers and recoil visualize the result. There is no health simulation.
- Import a self-contained glTF or GLB to replace the primary dummy. The model is centered and scaled to the target height. Contact points remain those of the training rig. External dependencies and character animation retargeting are unsupported.

## Combos

Select **2–6** under Combo for a duel. The number counts attacks by the blue knight. The red opponent replies twice. The blue knight dodges the first reply, blocks the second and counters with the last selected attack. The Dodge and Block segments are additional beats. Switch Side to Cinema to follow each exchange, or drag to adjust the angle. The entire sequence supports replay, speed changes and timeline scrubbing.

Select **1** to return to the four-second training clip with your previous target, model and attachments. Duels use the built-in rival and the weapon paired with the selected attack. Defensive actions follow the timeline automatically.

## Ultimate Skills

Choose an ultimate below the original attacks or in the **Attack** menu for either knight. The original five ultimate examples are Heaven's Judgment, Thunder Dragon, Crimson Moon, Phoenix Rebirth and Black Hole. Together they also demonstrate Time Fracture, Dimensional Rift and Ice Prison.

In Cinema, Dynamic follows the caster through the windup, opens out for the effect and settles on the impact. Select another camera in Cinema Director for a specific angle. Side view keeps manual orbit.

Time Fracture slows playback and holds the defender before the slashes land. Phoenix Rebirth rises from the caster and flies to the contact point. Each ultimate uses the existing single contact or shield interception. Dodges avoid contact. The effects do not change health or revive a defeated character.

### Summoned forms

33 ultimates call a form that is sculpted in code, with its own bones and surface shaders. All of them release at 42% of the clip and land at 68%, like the other ultimates.

| Ultimate | What happens |
|---|---|
| Imperial Dragon | A horned dragon coils up behind the caster, then flies along a curve and dives at the contact point |
| Vermilion Phoenix | A phoenix with separate flight feathers and long tail plumes rises in a pillar of fire and swoops |
| White Tiger | A striped tiger with a full coat of fur roars, leaps over the caster and leaves glowing claw marks |
| Black Tortoise | A tortoise with a snake on its shell rises from the ground, walks forward, rears up and stomps out a shockwave |
| Dharma Colossus | A many-armed deity on a lotus stands behind the caster and pushes out a palm of light |
| Myriad Swords | 360 swords form four rings behind the caster, then pour onto the target behind one great sword |
| Buddha Palm | A golden hand comes out of the clouds, presses down and leaves its print in the ground |
| Kun Peng | A giant starry fish breaches behind the caster, becomes a great bird between a sun and a moon, and stoops with its talons |
| Thunder Suanni | A golden lion with a curled mane roars, charges ball lightning in its jaws, gallops and slams |
| Six Realms Wheel | Six floating worlds, each before a black hole, turn on a chained wheel, surround the target and fall into one hole |
| Bell of Ages | A bronze bell puts itself together from its pieces, drops over the target and is struck by a log |
| Nine-Leaf Sword | A plant with nine blades for leaves grows behind the caster and sends out sweeps of grass blades |
| Mirrored Selves | Seven armored doubles step out of mirrors and strike together |
| Divine Willow | A half-burnt willow turns its shoots into golden chains that bind and pierce the target |
| Heavenly Tribulation | A storm opens above the target, and an armored finger and a pillar of lightning come down |

Eighteen palms call dragons. Each has its own hexagram on the ground, its own colors and its own way to strike:

| Ultimate | What happens |
|---|---|
| Repentant Dragon Palm | The dragon stops short of the target, and the strength it held back follows as a palm of light |
| Soaring Dragon Palm | Straight up into a cloud, then down from above |
| Field Dragon Palm | Low over a field of grain that bows out of the way |
| Wild Goose Palm | Wild geese rise beside the dragon and break over the target |
| Hidden Dragon Palm | A glow runs under the ground until the dragon breaks out below the target |
| River Dragon Palm | The dragon crosses on the crest of a river |
| Coiling Dragon Palm | Wound up like a spring, then a leap |
| Abyss Dragon Palm | One dragon dives into a whirlpool, and a greater one leaps out |
| Twin Dragon Palm | Two dragons take the target between them and draw up a pillar of water |
| Tail Sweep Palm | The dragon wheels round, and its tail follows like a whip |
| Sudden Dragon Palm | Into one gate, and out of another behind the target |
| Six Dragon Palm | Six dragons rise from a hexagon, open like a flower and close |
| Cloud Dragon Palm | A bank of cloud sinks on the target with the dragon inside |
| Waning Dragon Palm | The dragon gives away its scales on the way, and the pearl in front of it takes them in |
| Warring Dragon Palm | A bright and a dark dragon fight in the air and fall together |
| Frost Dragon Palm | Frost creeps ahead, and ice breaks out of the ground |
| Ram Horn Palm | Lowered horns against a fence: once, twice and through |
| Quaking Dragon Palm | The dragon throws itself down, and the ground carries the blow outward |

A form is built when you choose its technique or load a plan that uses it, which can hold the page for a moment the first time, up to about 2 seconds.

The Side view stays level with the fighters, so it cuts off the top of the tallest forms. Cinema shows them whole.

The Effects library of the Studio plays the same forms without fighters. Choose the category **summon** there.

### Ultimate Clash

Choose an Ultimate Skill in **Attack**, set the other knight’s response to **Ultimate Clash** and select their ultimate in the field below. Change the response before switching back to ordinary attacks. Both sides can choose any of the 47 ultimates, including the same one. The two streams meet in the middle and push against each other. One blocked contact triggers the burst and both fighters recoil. Time Fracture joins the exchange without freezing the opposing cast. Dynamic Cinema follows both fighters and slows at contact. Other camera choices remain available.

Load Solar Nova, Tidal Serpent, Gravity Lance, Jade Cyclone, Starfall, Aurora Prism or any of the summoned forms for two different clashes separated by an exchange of attacks.

## Fight Plans

Choose a Survival hero for **Blue** and **Red** independently. Both sides can use the same model. Each saved plan remembers its pair. Examples and older plans open with Dawn Knight and Ember Titan. Weapons follow the selected technique. Training uses Dawn Knight and keeps the target import controls.

Open **Fight Plans** to edit the selected attack or automatic combo. Use **Add attack** to copy the selected step, then choose Blue or Red, a technique, Dash or Step and the other knight's response. A successful dodge, block or perfect parry followed immediately by the defender's own attack creates a counter. Change the order by dragging rows or using the arrows. Select a row to preview it. Edits pause playback.

The plan library includes 62 examples. Choose one and select **Load** to replace the current draft. Save any pending edits first. Each example opens as a copy with a blank name. Try **Vault Breaker** to see all six additional techniques in one exchange. The original twelve techniques include Rising Slash (upward sword cut), Whirlwind (spinning cut), Low Sweep (spear), Vault Breaker (jumping hammer strike), Ember Volley (three converging flames) and Storm Lance (electric thrust). Each volley has a single contact event unless dodged.

Try **Perfect Parry**, **Weapon Clash**, **Shield Break**, **Air Combo**, **Teleport Strike** or **Finisher**. Each can be edited for either knight. A parry deflects the incoming strike in slow motion. Assign the next attack to the defender for a counter. A clash locks both blades and recoils both fighters. Blocks accumulate cracks independently on each shield. Only **Shield Break** shatters it and resets its cracks.

Use **Action** to chain Launch, one or more Air Combo steps and Air Slam. Teleport Strike swaps sides until another teleport or the loop resets. Finisher adds a windup, light burst and knockback on hit. Afterimage controls trails on dashes, teleports and dodges for that exchange.

Open **Cinema Director** to set the camera, speed, shake multiplier and depth of field per exchange. Select a shot above the attack timeline to inspect that step. Editing a director control enables Cinema. Bullet Time slows playback around contact while the camera orbits. The playback speed multiplies the step speed, and the clock shows clip time. The global shake checkbox overrides per-shot shake.

Both knights blend recovery into the next windup. Cinema uses a shared view at each transition, including the loop point. Scrubbing restores the same shot.

Use **Replay** to run the full plan. Choose **Cinema** for a camera that tracks the active fighter, projectile and response. The colored timeline identifies the attacker. Toggle **Fight Plans** again to return to the training or combo controls.

Enter a plan name and choose **Save**. An existing name changes the button to **Update**. Choose a saved name and **Load** to replace the draft. Saves are browser-local and can be session-only when storage is unavailable. Closing the panel keeps the draft until you reload the page.

## Elemental reactions

Use **Elements** in Combat to repeat a training attack with two elements over eight seconds or alternate the pair on the blue knight's strikes in a quick combo. Choose **None** for the original clip. Ice + Hammer requires Meteor Hammer or Vault Breaker. In Fight Plans, set **Element** independently for each attack by Blue or Red. A saved plan without elements still plays as before.

A hit leaves a colored area on the floor centered below the contact. Its radius is 1.55 world units and it lasts 4.5 seconds of clip time. A compatible hit from either side within that radius consumes the newest compatible area. The resulting effect can linger without its colored border. Blocks, parries, clashes, shield breaks and dodges do not apply elements. These are visual reactions without additional damage events.

| Sample | Trigger |
|---|---|
| Steam | Fire and Ice |
| Chain Lightning | Water and Lightning |
| Fire Tornado | Wind and Fire |
| Ice Shatter | Ice followed by Meteor Hammer or Vault Breaker with Element set to None |
| Eclipse | Dark and Light |
| Magma | Earth and Fire |

The elemental pairs work in either order except for the physical hammer strike. In **Chain Lightning**, Blue wets one side of the arena and Red teleports across it to trigger lightning. With three training dummies, the discharge links the other targets. Surface ripples use each fighter's root position and height. Grass, scorch marks, steam, frost, cracks and flying stones are visual layers on the existing arena.

## Workspace API

Call `techniques()` for the full list accepted by `Combat` and `Combo`. The original `attacks` array lists the six weapon archetypes. Use `baseAttack(technique)` to resolve one.

Pass a non-empty array of `FightStep` objects to `new Combo(steps)` to compile a mixed plan. Each step specifies `attacker` (0 blue or 1 red), `attack`, `dash` and `outcome` (hit, guard, dodge, parry, clash or break). Guard, parry and clash report blocked contacts. Dodge emits no contact. Optional fields are `element` (fire, ice, water, lightning, wind, earth, dark or light), `action`, `camera`, `afterimage`, `speed` (0.25–2), `shake` (0–2) and `depth` (0–1). For Ultimate Clash, use `outcome: "clash"` with `opposingUltimate` set to an ultimate name. Both techniques must be ultimates. Omit that field for Weapon Clash. Impact targets still identify the defender even when the contact point is at the midpoint.


The combat package exports `Combo(attack, length)` as a class. Sample `at(seconds)` for the active beat and normalized progress. The `events(from, to)` interval is open on the left and closed on the right. Target 0 is the blue knight, target 1 the rival. A dodge emits no impact. A block emits a blocked impact.


The [combat package](../../packages/combat/src/index.ts) samples world-space points independently of the renderer. Bind a name to a function returning a column-major 4×4 transform. Rebind to change the offset or bone.

```ts
import { Attachments, Combat } from "@genavfx/combat"
import type { Object3D } from "three"

export function launch(tip: Object3D, shield: boolean) {
  const anchors = new Attachments()
  anchors.bind("tip", () => {
    tip.updateWorldMatrix(true, false)
    return tip.matrixWorld.elements
  })
  return new Combat("Frost Needle", anchors.resolve("tip"), shield, 1)
}
```

Sample the launch pose at 1.25 s. Call `projectile(t)` for a point in flight or null outside it. Call `events(from, to)` once per forward interval within the four-second clip. It includes the end and excludes the start. Split intervals at loop boundaries. The showcase dispatches bubbling `impact` events on the canvas with time, point, target index and blocked flag in `detail`. Scrubbing redraws without emitting events. The `trail` helper accepts oldest-first base and tip pairs, RGB and opacity.

Run `bun run test-combat` after building. Inspect the PNG captures under `test-results/combat`. The separate Studio smoke test writes `test-results/catalog.png` for all 30 authored compositions.
