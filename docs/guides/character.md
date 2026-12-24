# Character example

The Character example attaches any of the 30 catalog effects to a bone of a rigged character, so that the effect follows the animation. The character can also hold an imported weapon, and the effect can follow the end of that weapon. It starts with a bundled 3D character that has a skeleton and four clips. The model was made with Tripo Studio. The [asset terms](../../ASSETS-LICENSE.md) give its source and license.

## Run it

Follow the [setup](../../README.md), then run:

```sh
bun run character
```

Open http://localhost:4288. After `bun run build` you can instead open `examples/three-character/dist/GenaVFX-Character.html` directly in Chrome.

1. Keep the sample or choose **Import GLB / glTF**. **Sample character** restores the sample after an import.
2. Choose a clip under **Animation**. Pause or drag the timeline to inspect a pose. The sample has the clips Idle, Cast, Slash and Walk.
3. Optionally choose **Import weapon GLB / glTF**. See [Hold a weapon](#hold-a-weapon).
4. Choose a body point under **Attach to**. The name of the matching bone appears below it.
5. Choose an effect. Drag the view to orbit and scroll to zoom.
6. Optionally choose **On swing** under **Trigger**, so that the effect plays only when the chosen point moves fast. See [Play on a swing](#play-on-a-swing).

A model without clips stays in its original pose, and the timeline covers one pass of the effect.

## What a model needs

- **A skeleton.** The file must contain a skinned mesh with bones.
- **Embedded resources.** Use a GLB, or a glTF with data URIs. Files that reference external URLs are rejected, and nothing is fetched.
- **Recognisable bone names.** At least one hand, head, chest, hip or foot bone must match the rules below.

The model is scaled to 1.8 units tall and centered on the ground. A rejected file leaves the current character in place.

### Recognised bone names

The table in [humanoid-anchors.ts](../../examples/three-character/src/humanoid-anchors.ts) decides which bones are offered. It removes a leading `mixamorig`, then splits the name into words at capital letters, digits, underscores and other separators. Case does not matter after that.

| Attach to | Words the bone name must contain |
|---|---|
| Right hand, Left hand | `hand` and a side |
| Right foot, Left foot | `foot` and a side |
| Head | `head`, without a side |
| Hips | `hips`, `hip` or `pelvis`, without a side |
| Chest | `upper` and `chest`, else `chest`, else the `spine` bone with the highest number. Always without a side |

A side is the word `right` or `r`, or `left` or `l`. These names all give the right hand:

| Naming style | Example |
|---|---|
| Mixamo | `mixamorig:RightHand` |
| VRoid | `J_Bip_R_Hand` |
| Unreal | `hand_r` |
| Plain | `RightHand` |

- When several bones match, the first one in the hierarchy wins, reading parents before children. The chest uses the order in the table instead.
- Finger bones never count as a hand or foot. They are found by the words `thumb`, `index`, `middle`, `ring`, `pinky`, `little` and `finger`.
- Helper bones are skipped. They are found by the words `ik`, `twist`, `roll`, `end`, `top`, `nub`, `pole` and `target`.
- Body points without a match are left out of the list.

The Three.js loader removes dots from node names before this step. `hand.R` therefore still works, because the capital letter marks the side, but `hand.r` becomes `handr` and is not recognised.

## Hold a weapon

**Import weapon GLB / glTF** puts a second model in the character's hand. The file needs embedded resources like a character, but no skeleton. No weapon is bundled.

| Control | What it sets |
|---|---|
| Hand | The hand bone that the weapon follows. Only hands found on the character are listed |
| Size | The length of the weapon's longest side, from 0.2 to 2.4 units. It starts at 0.9 |
| Grip X, Y, Z | The point of the weapon that sits in the hand, on each axis of the weapon's own bounding box. -1 and 1 are the two faces and 0 is the middle |
| Turn X, Y, Z | Rotation about that point in degrees, applied as Euler angles in XYZ order |

- A new weapon is held at -0.8 on its longest side, which is near the low end, and is not turned. Its axes then line up with the axes of the hand bone, which differ between rigs, so most weapons need **Turn**.
- **Attach to** gains the entry **Weapon tip** and switches to it. The file name appears below it.
- The tip is the centre of the bounding-box face opposite the held point, on the axis along which that point lies farthest from the middle. A sword held near its hilt ends at the far end of the blade. A weapon held at its exact middle ends at the positive end of its longest side.
- The weapon stays when you change the character and moves to a hand of the new one. It is removed when the new character has no recognised hand bone, and a weapon cannot be imported for such a character.
- **Remove weapon** takes it away. A rejected weapon file leaves the current weapon in place.

For example, take a half-open fan that stands 1 unit tall along Y and 0.55 wide along X, with its pivot on the high X edge. It sits in a Mixamo right hand, pivot in the palm and arc towards the thumb, with **Grip X** 0.85, **Turn Y** 180 and **Size** 0.7. The values are not saved.

[held-weapon.ts](../../examples/three-character/src/held-weapon.ts) places the weapon. In each frame it copies the world position and rotation of the hand bone, but not its scale, so the weapon keeps its size on a skeleton that is scaled internally. The rules for the starting grip and the tip are in [weapon-grip.ts](../../examples/three-character/src/weapon-grip.ts), which has no engine imports.

## Play on a swing

**Trigger** decides when the effect is drawn.

| Trigger | What you see |
|---|---|
| Always | The effect loops all the time. This is the starting value |
| On swing | The effect is hidden until the point under **Attach to** moves faster than **Swing speed**. It then plays one pass and is hidden again |

- **Swing speed** appears with **On swing**. It ranges from 0.5 to 8 units per second and starts at 3. The character is 1.8 units tall.
- A swing starts when the point becomes faster than that speed and ends when it becomes slower than half of it. A point that stays fast in between counts as one swing.
- Each swing starts the effect from its beginning. A new swing during a pass starts it again.
- The effect still follows the point while it plays.
- Importing a weapon switches **Trigger** to **On swing**. Removing the weapon leaves it as it is.
- A pass that is longer than the rest of the clip continues into the next loop, so the start of a clip can show the end of the pass from its last swing.
- A model without clips never shows the effect, and neither does a clip in which the point stays slow.

For example, the fan fitted under [Hold a weapon](#hold-a-weapon) moves its tip at up to 0.15 units per second in the Idle clip of the sample character, 1.3 in Walk, 5.2 in Cast and 7.2 in Slash. At the starting speed of 3, Slash plays the effect once, from its main cut at 1.97 s, Cast plays it more than once, and Idle and Walk never do. The bare right hand reaches 3.2 units per second in Cast and 7.3 in Slash, so both clips also play the effect without a weapon.

[swing-detection.ts](../../examples/three-character/src/swing-detection.ts) finds the swings and has no engine imports. [swing-trigger.ts](../../examples/three-character/src/swing-trigger.ts) connects it to the page. When the clip, the point, the effect, the grip or the speed changes, it poses the clip 60 times per second of clip time, records where the point is, and keeps the times at which swings start. Each frame then asks how long ago the latest swing started. The answer depends only on the clip time, so a paused or dragged timeline shows the same picture as playback.

## How the effect is attached

[attached-effect.ts](../../examples/three-character/src/attached-effect.ts) is the whole integration. It has three parts:

1. **Follow a bone.** `follow` calls `Attachments.bind` from `@genavfx/combat` with a function that refreshes and returns the bone's world matrix. `resolve` calls that function each time, so it reads the current pose.
2. **Sample the effect.** `draw` calls `runtime.seek` with an absolute time, then passes `runtime.getRenderPackets()` to `ThreeAdapter.update`. The packets are a view into Wasm memory, so they are used before the next runtime call. Called without a time, `draw` hides the effect.
3. **Place it.** The effect is simulated around the origin. `draw` moves `adapter.object`, the Three.js group that holds it, to the resolved bone position.

The order in each frame matters: pose the skeleton, move a held weapon to its hand, draw the effect, then render the scene.

## Reuse it in your scene

Copy `attached-effect.ts` into an app in this workspace that depends on `@genavfx/core`, `@genavfx/three`, `@genavfx/combat` and `three`. Then connect it to your own mixer and bone:

```ts
import { createRuntime, presets } from "@genavfx/core"
import type { AnimationMixer, Object3D, Scene } from "three"
import { AttachedEffect } from "./attached-effect"

export async function attach(scene: Scene, mixer: AnimationMixer, bone: Object3D) {
  const effect = new AttachedEffect(await createRuntime(), scene, 0.34)
  effect.play(presets[0])
  effect.follow(bone)
  let seconds = 0
  return {
    // Call before renderer.render in every frame.
    update(dt: number) {
      mixer.update(dt)
      seconds += dt
      effect.draw(seconds)
    },
    dispose: () => effect.dispose(),
  }
}
```

- The third constructor argument is the effect size. Presets span a few units, and 0.34 suits a character 1.8 units tall.
- Give each `AttachedEffect` its own runtime. `seek` moves every running instance in a runtime to the same time, and `dispose` frees the runtime.
- The scene must not be scaled, rotated or moved, because a world position is written to the group's local position.
- `Attachments.bind` also accepts an offset in the bone's local axes and units. The example does not use it.

To hold a weapon as well, copy `held-weapon.ts` and `weapon-grip.ts`. Pass a parsed glTF to `new HeldWeapon(gltf, name)`, add its `root` to the scene, call `hold(handBone)` and `set(grip)`, then call `update()` after the mixer in every frame. Pass `weapon.tip` to `effect.follow` to move the effect to the end of the weapon.

To play the effect on a swing, copy `swing-detection.ts` as well. Record the world position of the followed point at a fixed rate over one loop of the clip and pass the list to `swingStarts(path, rate, speed)`. In each frame, pass `sinceSwing(starts, clipTime, clipLength, preset.duration)` to `effect.draw`. It returns `undefined` when no pass is running, which hides the effect.

## Verification

Run `bun run test-character` after `bun run build`. [The test](../../tests/character.mjs) opens the standalone page in Chrome and checks that:

- all seven body points, the four sample clips and 30 effects are offered;
- the effect appears higher at the head than at a foot, on the correct side for each hand, and moves with the raised arm;
- a generated character with Mixamo-style names loads as glTF and as GLB, and its own clip moves the effect;
- a model without a skeleton and a file with an external buffer are rejected, and the current character stays;
- a generated weapon is drawn in the hand, and **Size**, **Turn**, **Grip** and **Hand** move the effect at **Weapon tip** as described above;
- with **On swing**, the effect is hidden in a still clip and before a swing, plays and moves with the point after a swing, and is hidden again after its pass; a lower **Swing speed** triggers on a slower movement, and importing a weapon switches **Trigger** to **On swing**;
- a weapon file with an external buffer and one without geometry are rejected, and the held weapon stays;
- the weapon moves to the hand of an imported character and is removed with a character that has no hand bone.

`bun test tests/integration/humanoid-anchors.test.ts` checks the naming rules, `bun test tests/integration/weapon-grip.test.ts` checks the starting grip and the tip, and `bun test tests/integration/swing-detection.test.ts` checks when a swing starts and how long its pass lasts. Captures are written to `test-results/character`.

## Limitations

- Bone detection only looks at names. The naming styles above were tested with generated files or name lists that use those names, not with files exported from Mixamo, VRoid or Unreal. The one real export is the sample character itself, which Tripo Studio rigged with its Mixamo skeleton preset: all seven body points and its four clips are recognised.
- Blender Rigify numbering is not handled. In a numbered spine chain that continues into the neck and head, the highest number is offered as the chest.
- The effect follows the position of the bone, not its rotation.
- There is no control for the effect size in the page.
- The bundled character makes the standalone page about 5.7 MB. Its textures need a browser that supports WebP.
- A swing is any fast movement of the followed point. Its direction and the meaning of the clip are not considered, so a wind-up can trigger the effect as well as a cut. **Swing speed** is not shown as a number and is not saved.
- A weapon is fitted by hand. The starting grip suits a weapon whose handle is at the low end of its longest side, and no rotation is guessed from the rig. The page neither saves the values nor shows them as numbers.
- The weapon tip comes from the bounding box, not from the shape of the mesh. Animations and skeletons inside a weapon file are ignored. Only one weapon can be held.
- One real pair was fitted by hand: the sample character with a Tripo Studio fan of 23,055 triangles. The values are the example under [Hold a weapon](#hold-a-weapon).
