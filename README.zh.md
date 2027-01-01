<p align="center"><img src="docs/media/logo.webp" alt="GenaVFX" width="220"></p>

# GenaVFX

**Create Once. Render Anywhere.** · 0.1.0-alpha.1 · [English](README.md) · [Tiếng Việt](README.vi.md) · [在线演示](https://vfx.quickplaynow.com/)

GenaVFX 是一个在本地运行的程序化特效（VFX）运行时，附带用于浏览和调节特效的 Studio。三十个原创预设都通过同一套编译为 WebAssembly 的 Rust 模拟运行。模拟只输出纯数值数据包，因此同一个特效既可以在 Three.js、PixiJS 和离屏的原生 wgpu 原型中播放，也可以导出为透明背景的精灵图（sprite sheet）。一切都在你自己的机器上运行，不需要任何服务或账号，也不收集遥测数据。这是预发布软件。SDK 软件包已作为 alpha 版本[发布到 npm](https://www.npmjs.com/~genavfx)。

<p align="center"><img src="docs/media/showcase-hero.webp" alt="Scenes 工作区中的四种召唤技能：一条火龙飞过殿前广场扑向身披盔甲的英雄，一只凤凰从火柱中俯冲而下，一只巨鸟在符文石阵上空的日月之间俯冲，一只白虎从施法者头顶跃过" width="100%"></p>

## 动态效果

这里的每段动画都录制自本仓库中的应用和示例。

### 召唤技能

33 种终极技能会召唤一个用代码雕塑的形体，带有自己的骨骼和表面着色器。场景 Celestial Court 和 Astral Altar 在对决中展示其中 19 种，在 Combat 中双方角色都可以施放它们，Studio 的 Effects 库则在没有角色的情况下播放它们。[Combat 指南](docs/guides/combat.md)介绍了全部 33 种。

| Myriad Swords | Black Tortoise | Thunder Suanni |
|:-:|:-:|:-:|
| ![Myriad Swords：殿前广场上，剑环在施法者身后成形，然后倾泻到目标身上](docs/media/showcase-myriad-swords.webp) | ![Black Tortoise：一只背上盘着蛇的绿色巨龟穿过殿前广场，走向另一位英雄](docs/media/showcase-black-tortoise.webp) | ![Thunder Suanni：一头金色狮子在星空下奔过符文石阵](docs/media/showcase-thunder-suanni.webp) |
| **Divine Willow** | **Six Realms Wheel** | **Heavenly Tribulation** |
| ![Divine Willow：一棵枝条发光的柳树在目标上方升起](docs/media/showcase-divine-willow.webp) | ![Six Realms Wheel：悬浮的世界在带锁链的轮盘上围绕目标转动](docs/media/showcase-six-realms-wheel.webp) | ![Heavenly Tribulation：目标上空风暴开启，雷电落下](docs/media/showcase-heavenly-tribulation.webp) |

### 工作区

| Studio | [Combat](docs/guides/combat.md) | Survival |
|:-:|:-:|:-:|
| ![Studio：从下方的特效库中选出的召唤形体在视口中依次播放](docs/media/showcase-studio.webp) | ![Cinema 视角下的 Combat：一条火龙和一只火凤凰在两名角色之间相撞](docs/media/showcase-combat.webp) | ![Survival：俯视视角下，一位英雄在竞技场的敌群中施放终极技能 Imperial Dragon](docs/media/showcase-survival.webp) |
| 浏览和播放 158 个效果 | 59 种招式、连招和可编辑的 Fight Plans | 六位英雄、47 种终极技能和六波敌人 |

![GenaVFX Studio：视口中是 Ember Arc 火焰特效，其下方是时间轴，最底部是特效目录](docs/media/studio.jpg)

| Lab 编辑器 | Character 示例 |
|---|---|
| ![Lab 正在编辑 Celestial Rebirth 展示作品：左侧是素材库，中央是多层魔法阵和发光穹顶，右侧是图层属性](docs/media/lab-editor.jpg) | ![Character 示例：一个头戴宽檐斗笠、身着多层服装的 3D 角色向前推出右手，Ember Arc 特效跟随手部移动](docs/media/character.jpg) |

![五个 Lab 展示作品的缩略图总览，每行一个，分别在时间轴的 10%、30%、50%、70% 和 90% 处采样：Solar Rupture、Glacial Judgment、Tempest Fang、Astral Singularity 和 Celestial Rebirth](docs/media/lab-showcases.jpg)

### 示例

每个示例都是针对一类特效的小应用。**应用与示例**一节的表格列出了每个示例的内容和运行方法。

| [Skills](docs/guides/skill-effects.md) | [Parcel](docs/guides/parcel.md) | [Temporal](docs/guides/temporal-effects.md) | [Mechanical](docs/guides/mechanical.md) |
|:-:|:-:|:-:|:-:|
| ![Skills：俯视视角下，战斗特效在绿色场地上的混战中接连释放](docs/media/showcase-skills.webp) | ![Parcel：一堆纸箱包裹打开，然后变成玻璃](docs/media/showcase-parcel.webp) | ![Temporal：一名骑行者沿赛道冲过环形传送门，带有速度线](docs/media/showcase-temporal.webp) | ![Mechanical：一组特效序列在工作台上运行](docs/media/showcase-mechanical.webp) |
| **[Attached effects](docs/guides/attached-effects.md)** | **[Planet](docs/guides/planets.md)** | **[Drawing](docs/guides/strokes.md)** | **[Particles](docs/guides/particles.md)** |
| ![Attached effects：尾焰跟随旋转的喷嘴，随后电弧在两个移动点之间跳动](docs/media/showcase-attached.webp) | ![Planet：一颗小行星上先是流动的海洋，然后是瀑布](docs/media/showcase-planet.webp) | ![Drawing：一个符文用发光的墨迹自行绘出，随后蝴蝶沿路径飞行](docs/media/showcase-drawing.webp) | ![Particles：粒子预设在一个旋转的小房间中播放](docs/media/showcase-particles.webp) |

## 快速体验

你需要 [Bun](https://bun.sh) 1.5.0、Node 24 和 Chrome。不需要安装 Rust，因为生成好的 WebAssembly 文件已包含在仓库中。

```sh
bun install --frozen-lockfile
bun run dev
```

访问 http://localhost:4285，按 Ctrl+C 停止。

要获得独立的 HTML 文件，请运行 `bun run build`。每个文件都包含自身所需的脚本、着色器、预设和 Wasm，无需服务器即可直接在 Chrome 中打开。第三方声明嵌入在每个文件中，同时也会写入其旁边的文本文件。如果构建时未安装 Cargo，这些声明会被标记为不完整，相应文件不得再分发。参见[第三方声明](THIRD_PARTY.md)。

### 应用与示例

| 名称 | 展示内容 | 开发命令 | `bun run build` 后的独立文件 |
|---|---|---|---|
| Studio | 浏览和播放 158 个效果，导出其中 125 个，并调节 30 个分层效果 | `bun run dev`，然后打开 [/](http://localhost:4285) | `apps/studio/dist/GenaVFX.html` |
| [Lab](docs/guides/laboratory.md) | 用 20 种基础图元组合图层，附五个展示作品 | `bun run dev`，然后打开 [/lab](http://localhost:4285/lab) | `apps/studio/dist/GenaVFX-Lab.html` |
| Scenes | 十个带预设镜头的原创动画场景 | `bun run dev`，然后打开 [/scenes](http://localhost:4285/scenes) | `apps/studio/dist/GenaVFX-Scenes.html` |
| Survival | 撑过六波敌人 | `bun run dev`，然后打开 [/survival](http://localhost:4285/survival) | `apps/studio/dist/GenaVFX-Survival.html` |
| [Combat](docs/guides/combat.md) | 攻击、连招和可编辑的 Fight Plans | `bun run dev`，然后打开 [/combat](http://localhost:4285/combat) | `apps/studio/dist/GenaVFX-Combat.html` |
| [Character](docs/guides/character.md) | 将特效绑定到你自己的带骨骼绑定的 GLB 或 glTF 模型的某根骨骼上，或绑定到其手中的武器上 | `bun run dev`，然后打开 [/character](http://localhost:4285/character) | `apps/studio/dist/GenaVFX-Character.html` |
| [Particles](docs/guides/particles.md) | 游戏玩法特效：播放、调节和编辑 95 个粒子预设，并在可旋转的房间中查看 | `bun run particles`（端口 4291） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Planet](docs/guides/planets.md) | 小行星上的海洋、河流、瀑布、摇曳和生长的植物、云、光晕、光束和粒子，带滑块 | `bun run planet`（端口 4292） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Drawing](docs/guides/strokes.md) | 实时墨迹、线帽、虚线、显现、溶解、符文、激光、沿路径的特效，以及蝴蝶、鱼和萤火虫的[群体](docs/guides/swarms.md) | `bun run drawing`（端口 4293） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Attached effects](docs/guides/attached-effects.md) | 运动部件上的特效：旋转喷嘴的尾焰、可更换的挂点、接触尘雾、气泡尾迹，以及两个移动点之间的电弧 | `bun run attached`（端口 4297） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Mechanical](docs/guides/mechanical.md) | 工作台上按材质区分的撞击、沿路径的脉冲、弹簧、铃铛、气流、磁场、光束、水花、尾波和拖尾，并附一段可跳转、可放慢的序列 | `bun run mechanical`（端口 4294） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Temporal](docs/guides/temporal-effects.md) | 速度线、飘带、冲刺、残影、时钟碎片、传送门、碎裂的地面、换装扫光、脚步扬尘和空气效果，围绕一段可倒放、跳转和平移的骑行 | `bun run temporal`（端口 4296） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Skills](docs/guides/skill-effects.md) | 俯视视角的战斗特效：斩击、光环、闪电、撞击、火焰、冰霜、光束、投射物、地面区域、护盾、预警和灵气，可逐个播放，也可在混战中观看 | `bun run skills`（端口 4298） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Parcel](docs/guides/parcel.md) | 一堆会变成玻璃、摇晃并打开的纸箱包裹，带有碎屑、胶带、泡沫填充粒、爱心和爪印 | `bun run parcel`（端口 4299） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Weather](docs/guides/weather.md) | 相机周围的雨、雪、沙尘和落叶，带有一个保持干燥的房间和一个瞄准镜，以及闪电和高速飞行物的尾流 | `bun run weather`（端口 4300） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Kicks](docs/guides/kick-effects.md) | 用于球类游戏的十五种生物和形体：熔岩公牛、金色鲤鱼、牌墙、覆盖球门的莲花等 | `bun run kicks`（端口 4301） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [Events](docs/guides/event-effects.md) | 带着引线的角色冲刺离开：定时序列、网格冲击波、图集动画精灵、蒙皮网格残影和自适应预算 | `bun run events`（端口 4302） | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [three-minimal](examples/three-minimal/src/main.ts) | 最精简的 Three.js 集成 | `bun x vite examples/three-minimal` | 无。`bun run build-examples` 生成常规的 Web 构建 |
| [pixi-minimal](examples/pixi-minimal/src/main.ts) | 最精简的 PixiJS 集成 | `bun x vite examples/pixi-minimal` | 无。`bun run build-examples` 生成常规的 Web 构建 |

在任意工作区中点击 GenaVFX 徽标即可打开工作区选择器。工作区标签页链接到 Lab、VFX（即 Studio）、Combat、Scenes、Survival 和 Character。离线使用时，每个 HTML 文件都可独立运行，但要让文件之间的链接生效，请将它们放在同一个文件夹中。

### Studio

- 使用 **Effects** 按名称、标签或类别浏览特效目录。可以试试 Ember Arc、Frost Needle 或 Golden Ascension。
- 打开 **Tune** 可修改颜色、强度、发射量和随机种子，或添加第二个实例。将该面板滚动到 Performance，可实时查看帧时间百分位数、模拟与渲染开销、实例数量和内存。
- 拖动预览画面可 360° 环绕观察，右键拖动平移，滚动缩放。暂停后拖动时间轴可检查单帧。
- 选择 Auto 可根据帧时间自动调整画质。
- 在更换机器或清除浏览器存储之前，请导出 JSON。自动保存只是浏览器本地的单份草稿，而对于直接从磁盘打开的文件，存储方式因浏览器而异。
- **Grid** 用于开关视口背景网格。透明 PNG 截图中不包含该网格。

### Lab

点击 **New** 新建空白组合，然后在 **Library** 中点击条目，或将其拖到预览或时间轴上。素材库包含作为预设的五个展示作品、20 种基础图元、展示作品中的单个图层，以及 **My FX** 中你自己的组合。使用预览角落的工具或按键 1 到 4，可直接在预览中选择、移动、旋转和缩放图层。使用 Save 和 Load 以 JSON 文件保存和打开组合。My FX 只在当前浏览器中保存组合。离开前请先保存，因为 Lab 没有自动保存。其网格是随相机变化的地面参考线。参见[展示作品对比与耗时数据](docs/performance/visual-quality.md)。

### Survival

从六位英雄、12 种自动攻击和 47 种终极技能中各选一个。点击 **Begin run**。用 **WASD** 移动，**Space** 闪避，**Q** 施放技能，**Esc** 暂停。升级时按 **1–3** 或点选三个强化项之一。技能在等级 III 时进化。清完第六波即获胜。

离线构建版本内嵌了 `apps/studio/src/astral-guard.glb` 中原创的关节式盔甲模型库。修改模型源码后，请先在仓库根目录运行 `node apps/studio/tools/survival-models/bake.mjs`，再重新构建。

更换盔甲后，如需更新内嵌的六张肖像，请运行 `node apps/studio/tools/survival-models/capture-portraits.mjs`。

### Scenes

场景库包含法师对决 Vault of Embers 和 Afterglow，以及 Samurai Duel、Dragon Boss、Floating Islands、Cyber Arena、Frozen Lake、Army Battle、Celestial Court 和 Astral Altar。Celestial Court 发生在云上的殿前广场，Astral Altar 发生在星空下的遗迹。这两个场景展示召唤技能。选择 Play，或从某一幕开始播放。从 Cinematic 切换到 Side view 即可自由环绕观察。箭头按钮可逐个切换镜头。Export 将当前帧保存为 PNG。当浏览器存储可用时，星标保存在本地。

### Combat

- **训练**：对着假人测试 59 种招式，其中包括 47 种 **Ultimate Skills**。先开启 Shield 试试 Frost Needle，再用 Solar Furnace 攻击三个无护盾目标。要观看对决，请打开 Fight Plans，加载 Crimson Moon，然后切换到 Cinema 查看 Time Fracture。双方角色都可以使用全部 Ultimate Skills。其中 33 种会[召唤三维雕塑形体](docs/guides/combat.md)，从 Imperial Dragon（龙）、Kun Peng（鲲鹏）到十八式龙掌。点击 **Side** 可切换到 **Cinema**，相机会跟随每次攻击；点击 **Cinema** 返回。
- **Combo**：选择 2–6 与红色对手交战。蓝色骑士会自动闪避、格挡和反击。选择 1 返回训练模式。
- **Elements**：选择一对元素。此时两次训练攻击共持续八秒。命中后会留下一个持续 4.5 秒的彩色区域，在该区域内，任意一方的相容攻击命中都会触发元素反应。选择 **None** 恢复原始片段。
- **Fight Plans**：从 62 个示例中选择一个，然后点击 **Load**。试试 Solar Nova，观看两个同时施放的技能。将对终极技能的应对设为 **Ultimate Clash**，即可指定对方使用的技能。Crimson Moon 展示 Time Fracture 反制，Phoenix Rebirth 展示从施法者身上腾起的凤凰，Chain Lightning 展示劈向另一名骑士留下的水域的闪电，Finisher 则包含对撞、瞬移、破盾和空中连击。
- **编辑方案**：为每一步设置攻击方、招式、移动方式、元素和应对方式。**Add attack** 添加一步，拖动或使用箭头可调整顺序。紧接在成功闪避或格挡之后的攻击视为反击。Perfect Parry 弹开攻击，Block 使护盾增加裂纹，Shield Break 将护盾击碎。**Cinema Director** 可为每一步设置相机、速度、震动和景深。**Replay** 从头播放。命名存档保留在浏览器中。

其余操作和绑定 API 参见 [Combat 指南](docs/guides/combat.md)。

## 在你的项目中使用

SDK 软件包已[发布到 npm](https://www.npmjs.com/~genavfx)，标签为 `alpha`。使用时需要能处理 Wasm 资源的打包工具。示例使用 Vite。对于 Three.js：

```sh
npm install @genavfx/core@alpha @genavfx/three@alpha three@^0.188.0
npm install --save-dev @types/three
```

对于 PixiJS，请安装 `@genavfx/core@alpha`、`@genavfx/pixi@alpha` 和 `pixi.js@^8.24.0`。如果要改用本仓库的源码，有两种方式：

- **在本工作区内**，各软件包以 TypeScript 源码形式解析。最快的上手方式是修改 [three-minimal](examples/three-minimal/src/main.ts) 或 [pixi-minimal](examples/pixi-minimal/src/main.ts)。要创建新应用，请在 `apps/` 下新建一个文件夹，在其 `package.json` 中依赖 `"@genavfx/core": "workspace:*"` 和一个适配器，然后运行 `bun install`。
- **在其他项目中从源码使用**，请在此仓库运行 `bun run build-packages`。它会为每个软件包在 `dist/npm/<name>` 生成一个可安装的文件夹，其中包含 ES 模块、类型声明，core 包还包含 Wasm 二进制文件。按路径依赖这些文件夹，例如 `"@genavfx/core": "file:../genavfx/dist/npm/core"`，并自行安装适配器的对等依赖（peer dependency）：`three` 加 `@types/three`，或 `pixi.js`。`@genavfx/recorder` 按版本号依赖 core 和 three，因此需要添加一个 `overrides` 条目，将两者都指向它们的文件夹。`bun run test-packages` 用于检查这条路径：它将构建出的文件夹安装到仓库之外的一个项目中，依据随附的类型声明做类型检查，用 Vite 打包，并用 Three.js 和 PixiJS 渲染。recorder、combat、Lab 和 Scenes 的入口点在那里只做类型检查，并未在浏览器中运行。

以下是 three-minimal 的核心代码，假定你已经有了场景、相机和渲染器：

```ts
import { createRuntime, presets } from "@genavfx/core"
import { ThreeAdapter } from "@genavfx/three"
import type { Camera, Scene, WebGLRenderer } from "three"

export async function play(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const runtime = await createRuntime()
  const adapter = new ThreeAdapter()
  scene.add(adapter.object)

  const preset = presets.find(({ name }) => name === "Ember Arc")
  if (!preset) throw Error("Ember Arc preset missing")
  const definition = runtime.compileEffect(preset)
  runtime.spawnEffect(definition, [0, 0, 0])
  runtime.releaseEffect(definition)

  let previous = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, now - previous) / 1000
    previous = now
    runtime.updateRuntime(dt)
    // A view into Wasm memory. Use it before calling the runtime again.
    adapter.update(runtime.getRenderPackets())
    renderer.render(scene, camera)
  })

  return () => {
    renderer.setAnimationLoop(null)
    runtime.disposeRuntime()
    adapter.dispose()
  }
}
```

如果你没有自己的场景，`@genavfx/three` 中的 `Preview` 可将同样的数据包绘制到一个显式指定尺寸的画布上。需要在精确时间点采样时，请用 `seek` 代替 `updateRuntime`。参见[缓冲区生命周期](docs/architecture/render-packets.md)、[画质策略](docs/performance/quality.md)和 [PixiJS 指南](docs/guides/cross-engine.md)。

### 软件包

| 导入路径 | 提供内容 | 对等依赖 |
|---|---|---|
| `@genavfx/core` | `createRuntime`、运行时、预设和 Lab 组合 | 无 |
| `@genavfx/three` | `ThreeAdapter`、`Preview`、`AtlasCache` | `three` ^0.188.0 |
| `@genavfx/three/particles` | 用于[游戏玩法粒子](docs/guides/particles.md)的 `ParticleView`，用于网格高亮的 `GlowPulse` | `three` ^0.187.0 或 ^0.188.0 |
| `@genavfx/three/mount` | `objectMount`，把场景中的对象变成[运动部件特效](docs/guides/attached-effects.md)的挂点 | `three` ^0.187.0 或 ^0.188.0 |
| `@genavfx/three/flow`、`/water`、`/foliage`、`/atmosphere`、`/surface-presets` | [表面流动条带](docs/guides/surface-flow.md)，以及[水、植物和空气](docs/guides/planets.md) | `three` ^0.187.0 或 ^0.188.0 |
| `@genavfx/three/weather`、`/projectile-wake` | [相机周围的天气、闪电，以及高速飞行物周围的空气](docs/guides/weather.md) | `three` ^0.187.0 或 ^0.188.0 |
| `@genavfx/three/stroke`、`/swarm` | [笔画和路径](docs/guides/strokes.md)，以及[群体](docs/guides/swarms.md) | `three` ^0.187.0 或 ^0.188.0 |
| `@genavfx/three/lab` | 用于 Lab 组合的 `LabRenderer` | `three` ^0.188.0 |
| `@genavfx/three/scenes` | 用于动画场景的 `cue`、`duels` 和 `createDuelStage` | `three` ^0.188.0 |
| `@genavfx/pixi` | 面向 PixiJS WebGL 的 `PixiAdapter`、`createPreview` | `pixi.js` ^8.24.0 |
| `@genavfx/recorder` | 用于导出多方向 PNG 序列图的 `exportSpriteSheet` | `three` ^0.188.0 |
| `@genavfx/combat` | 战斗时序、`Combo`、`Attachments` 和武器拖尾 | 无 |

特效文档遵循[特效 schema](packages/schema/effect.schema.json)。Lab 文档遵循[组合 schema](packages/schema/composition.schema.json)。

## 跨引擎渲染

[能力矩阵与使用指南](docs/guides/cross-engine.md)涵盖 PixiJS 集成、原生渲染和导出选项。精灵图支持 1、4、8 或 16 个方向。

```sh
bun run compare --web-only
bun run test-sheets
bun run export-sheet presets/fire/ember-arc.genavfx.json examples/directional.json output/ember
```

不带该标志的 `bun run compare` 还会使用原生 wgpu 进行渲染，这需要 Rust 和一个 wgpu 适配器。

## 从源码构建

`bun run build` 使用已提交的 WebAssembly 文件，对工作区做类型检查并构建 Studio、Combat 和 Character。只有以下任务需要 Rust：

- 修改模拟逻辑：`bun run wasm` 以及所有 `cargo` 命令；
- 运行原生渲染器：`cargo run -p genavfx-wgpu` 和完整的 `bun run compare`；
- 在 `bun run build` 时生成完整的第三方声明；
- 运行 `node tools/check-workspace.mjs`。

请通过 rustup 使用 stable 版 Rust，并配备原生链接器。工具链文件会要求安装 Wasm 编译目标。要重新构建 WebAssembly 文件，需先安装一次版本匹配的 wasm-bindgen CLI，或使用其官方的 0.2.130 二进制文件：

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
bun run wasm
bun run build
```

每次修改 Rust 代码后都要运行 `bun run wasm`。它还会记录 Rust 源码的指纹；当已提交的文件比这些源码旧时，`node tools/wasm-stamp.mjs --check` 会失败。

在最初的 Windows 工作区中，`.local` 下的本地工具链未纳入 Git。在 PowerShell 中运行 `. ./tools/local-rust.ps1`，即可在当前 shell 中使用这些二进制文件，而无需安装 CLI。

## 验证

以下检查不需要浏览器：

```sh
bun run lint
bun run format
bun run test
node tools/wasm-stamp.mjs --check
```

`bun run format` 只报告格式问题。浏览器测试使用你本地的 Chrome，CI 则配置为使用 Playwright Chromium。请先构建：

```sh
bun run build
bun run smoke
bun run test-combat
bun run test-lab
bun run test-workspaces
bun run test-character
bun run build-examples
bun run test-examples
bun run build-packages
bun run test-packages
```

修改 Rust 代码时：

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo doc --workspace --no-deps
```

基准测试：

```sh
bun tools/benchmark/runtime.ts
bun run benchmark
bun run benchmark-lab
```

冒烟测试会在 127.0.0.1 的 4286 端口启动并关闭一个预览服务器。截图保存到 `test-results`。`bun run benchmark` 记录实际使用的 GPU，并在 `test-results/performance` 下写入 JSON 和 Markdown。参见[画质策略与内存检查](docs/performance/quality.md)和[实测结果](docs/performance/browser-report.md)。[贡献指南](CONTRIBUTING.md)列出了各类改动需要运行哪些检查。

## 状态与限制

- 这是 alpha 版本。本地验证仅在一台 Windows 机器上进行过。Verify 工作流已于 2026-12-22 在 GitHub 托管的 Ubuntu、Windows 和 macOS 运行器上通过。Pages 工作流已于 2026-12-22 发布演示站点。Release 工作流尚未运行过。
- Studio 需要 WebAssembly 和 WebGL2。没有 JavaScript 模拟回退方案。
- PixiJS 适配器仅支持 WebGL，绘制 XY 平面的正交视图。原生 wgpu 是一个离屏原型，仅在 Windows 上用 Vulkan 检查过。
- 移动端 GPU、其他浏览器以及持续数小时的会话尚未经过验证。
- npm 上的软件包是 alpha 版本，由人工发布，没有 npm provenance。是否发布到 crates.io 尚未决定。

延伸阅读：[实现状态与证据](docs/IMPLEMENTATION_STATUS.md) · [已知限制](docs/KNOWN_ISSUES.md) · [路线图](ROADMAP.md) · [更新日志](CHANGELOG.md) · [架构](docs/architecture/overview.md)

## 贡献与安全

参见[贡献指南](CONTRIBUTING.md)和[行为准则](CODE_OF_CONDUCT.md)。请按照[安全政策](SECURITY.md)中的说明私下报告漏洞。

## 许可证

- **源代码**（包括着色器）采用 [Apache-2.0](LICENSE) 许可。参见 [NOTICE](NOTICE)。
- `presets/` 下的**原创预设**和随附的角色模型采用 CC BY 4.0 许可。署名要求参见[素材条款](ASSETS-LICENSE.md)。使用 Studio 不会改变你所创作特效的所有权。
- **第三方代码**见[第三方声明](THIRD_PARTY.md)。[名称说明](TRADEMARKS.md)涵盖项目名称和第三方品牌。
