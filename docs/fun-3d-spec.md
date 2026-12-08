# Fun modes in real 3D — spec

Status: draft for review · Owner: Sushanth · Code: `site/src/fun`

## Goal

Rebuild the three fun-mode cuts (Inception, Slime, Dexter) so their set pieces are rendered in three.js with
film-grade realism: physically based materials, real light sources, HDR bloom on emitters only, tone mapping,
lens artefacts, weather. The bar is "a still frame could pass as a game render" (Cyberpunk-grade lighting and
material response), not cyberpunk *styling*. Each cut keeps its own world:

| Cut | World (unchanged) | What "realistic" means here |
| --- | --- | --- |
| Inception | dusk/rain city, hotel corridor, snow fortress, limbo shore | wet asphalt reflections, sodium street light, rain, fog, brushed steel |
| Slime | crystal cave at night, a gel slime | refractive-looking gel with rim/subsurface light, emissive crystals lighting rock |
| Dexter | bone-white lab, Miami dawn sea, donuts | wet blood with oxidised rims, string shadows, ocean with sun glitter, glazed dough |

## Non-goals

- No change to copy, data, chapter order, chapter ids, routes, HUD, intro/exit sequences, or scroll lengths.
- Scroll-driven transitions keep their existing input ranges (`useT` breakpoints). The 3D pieces read the same
  `scrollYProgress` motion values and map them to camera/geometry instead of CSS transforms.
- No new runtime dependencies. three@0.160 and its `examples/jsm` modules only.
- No textures or models downloaded at runtime; every texture is procedural (canvas or shader).

## Constraints

- Reduced motion: every GL piece accepts `progress = null` / `still` and renders a composed static frame.
- WebGL missing: canvas stays empty; the existing CSS/SVG fallback must still be behind it (keep fallbacks where
  they exist today; new pieces keep the replaced SVG mounted underneath and hide it only when GL starts).
- Performance: render only while on screen (existing `useGL` IntersectionObserver). Bloom is skipped in lite mode
  (`html.inc-lite`, or `prefers-reduced-data`, or `navigator.hardwareConcurrency <= 4`). DPR capped at 1.5 (1 in lite).
- Context budget: never more than ~6 live WebGL contexts on one page. Small repeated objects (donuts, slides,
  drops) are **baked once** to PNG data URLs by one shared offscreen renderer, then shown as `<img>`.
- Colour pipeline: linear workflow, `ACESFilmicToneMapping`, sRGB output. Custom shaders output linear values.
- Unslop rule: chrome (HUD, buttons, type) does not change. Glow exists only where a real light source exists.

## Architecture

### `gl/useGL.js` (extend)
Adds `renderer.toneMapping = ACESFilmic`, `shadowMap` (PCFSoft, off by default per scene), and exports
`isLite()`. Signature and behaviour otherwise unchanged so untouched callers keep working.

### `gl/real.js` (new) — shared realism kit
- `createPost(renderer, scene, camera, opts)` → `{ render(t), setSize(w,h), dispose() }`.
  RenderPass (MSAA ×4 HalfFloat target) → UnrealBloomPass (skipped in lite) → OutputPass (tone map + sRGB)
  → LensPass (radial chromatic aberration, vignette, animated film grain). Scenes using it need an opaque background.
- `studioEnv(renderer)` (RoomEnvironment → PMREM) and `envFrom(renderer, buildFn)` for custom light rooms.
- Procedural textures: `noiseTex(size, opts)` (tiling fbm), `normalFromNoise(...)`.
- GLSL chunk `NOISE` (hash, value noise, fbm) shared by shaders.

### `gl/water.js` (new)
Ocean surface `ShaderMaterial`: summed Gerstner waves in the vertex shader, analytic sky reflection with Fresnel,
sun glitter, depth tint. Exposes `waveHeight(x, z, t)` in JS (same formula) so floating objects bob correctly.
Used by Dexter's sea and Inception's limbo shore.

### `gl/bake.js` (new)
One lazily created offscreen renderer. `bake(key, size, build)` renders `build()`'s scene once to a PNG data URL,
caches by key, returns a promise. `useBaked(key, size, build)` hook returns the URL or null (null → keep SVG).

## Set pieces

### Inception
1. **CityFold** (Reality hero). Keep the two-hinge fold and camera path. Add: HDR window emission with blinds and
   colour variance, aviation beacons on tall roofs, sodium streetlamps (instanced poles + emissive heads + light
   pools in the ground shader), moving car head/tail lights on the avenue, 3D rain streaks, height fog with warm
   city glow, near ground as a `Reflector` with puddle mask (wet reflections), post (bloom + lens).
2. **Hallway** (Corridor). Keep planes and roll. Output linear HDR, add volumetric light cones under each ceiling
   lamp, dust motes, inverse-square falloff, post.
3. **TotemGL**. Brushed steel `MeshPhysicalMaterial` (metalness 1, anisotropy, roughness map), studio env, real
   shadow on a `ShadowMaterial` floor. Transparent canvas (sits over page), no post.
4. **MazeGL** (new, Dive). Circular maze extruded as concrete walls. Same ranges: walls rise with `draw`, maze
   rotates 0→120°, camera dives into the centre (replaces the CSS scale 0.8→14), centre light fades with `ls`.
5. **PeaksGL** (new, Fortress). Ridged-noise terrain, snow by slope, rock on steep faces, overcast sky, fog,
   falling snow, a lit concrete fortress on the far ridge. Replaces `<Peaks/>` in `.inc-l3__peaks`.
6. **LimboGL** (new, Limbo). Dusk sky with sun, water.js sea, two crumbling cliff cities whose blocks break off and
   fall into the sea over scroll. Replaces sky/sun/cliff divs; canvas is sticky inside an absolute wrapper.

### Slime
7. **SlimeGL**. Physical gel: clearcoat, sheen, slight iridescence, rim + wrap (subsurface-style) light added in
   `onBeforeCompile`, vertex jiggle, a faint inner core, glossy obsidian eyes, real shadow. Same hop/blink/mood API.
8. **CaveGL** (new, Cave). Opaque backdrop: rock cavern, instanced hexagonal crystals with HDR emission that light
   the rock through point lights, drifting magicule motes, light shaft from a crack, fog. Camera dolly driven by
   the existing `far/near` progress. Replaces the two crystal layers; eye/seal/slime/herb DOM stay on top.

### Dexter
9. **Spatter3D**. Shadow-catching wall so strings, pins and drops cast real shadows; vertex-coloured oxidised rims;
   gravity drips under large stains; raking light. Transparent (DOM labels stay aligned).
10. **SeaGL** (new, Slice of Life). Dawn sky + sun + water.js sea + a small white cabin cruiser that bobs on the
    waves. Boat x is unprojected from the existing `boatX` screen mapping so the "Slice of Life" label stays on it.
    Replaces `.dex-sea__dawn/__sun/__water/__boat` art (label kept).
11. **Baked objects** via bake.js: glazed donuts with sprinkles (Donuts), glass slides with smears (slide box),
    a wet blood drop + splat (cold open). SVG stays as fallback until the bake resolves.

## Detailed implementation plan

1. `useGL.js` tone mapping + `isLite`; write `real.js`, `water.js`, `bake.js`.
2. Inception: TotemGL → CityFold → Hallway → MazeGL (+ Dive edit) → PeaksGL (+ Fortress edit) → LimboGL (+ Limbo edit, CSS).
3. Slime: SlimeGL → CaveGL (+ Cave edit, CSS).
4. Dexter: Spatter3D → SeaGL (+ SliceOfLife edit, CSS) → baked donut/slide/drop (+ art fallbacks).
5. `npm run build` must pass; run dev server, screenshot each chapter of each cut, check console for GL errors,
   check reduced-motion still frames.
6. Commit with push-to-git rules (message under 5 words, no attribution).

## Acceptance
- Every listed piece renders without console errors in Chrome; build passes.
- Scrolling each cut top to bottom shows the same beats in the same order as before.
- Lite/reduced paths render a still frame or the SVG fallback, never a blank hole.

## Alternatives considered
- **One full-page renderer with scissor viewports.** Fewest contexts, but every set piece shares one canvas
  z-index, which breaks the existing DOM layering (copy over GL, GL over fallbacks). Rejected.
- **Pre-rendered video/image sequences.** Highest fidelity, but megabytes per cut and no reaction to scroll speed or
  pointer. Rejected; used only for tiny repeated objects (bake.js).
- **GL only for CityFold and SlimeGL.** Cheapest, but leaves most of each cut flat. Rejected by the brief.

## Risks and mitigations (from goldfish review, docs/review_design.md)
- Colour drift: every rewritten shader works in linear; only scenes with post rely on OutputPass.
- Context loss/budget: `useGL` creates the renderer when the canvas is within 1.5 screens and releases it
  (`forceContextLoss`) beyond that; on `webglcontextlost` the canvas gets `data-gl="off"` and the fallback shows.
- Frame time: `useGL` samples the first 90 frames; median > 22 ms adds `fun-lite` (bloom off, DPR 1, Reflector off).
- Reduced motion: `useGL(..., { still: true })` renders exactly one frame at a fixed time.
- Transparent canvases (Totem, Slime, Spatter) never use post and never use transmission.
- Waves: `heightAt` solves the Gerstner displacement with 3 fixed-point steps.
- Bake: runs in `requestIdleCallback`, reads the canvas in the same task, `premultipliedAlpha: false`.
- Delivery: one commit per cut (Inception, Slime, Dexter), each built and screenshotted before the next.
