# Goldfish review — design critic + zoom-out (fun-3d-spec.md)

Blockers
1. Existing CityFold/Hallway shaders output display-space colours; post OutputPass will wash them. Fix: linear constants in every rewritten shader.
2. Global ACES changes SlimeGL/Spatter3D/TotemGL. Fix: acceptable only because every useGL caller is rewritten in this change.
3. Context budget blown (~9 Inception, 6 Slime) because useGL creates on mount. Fix: create on near-intersection, forceContextLoss + dispose when 1.5 screens away.
4. No webglcontextlost handling. Fix: data-gl="off" on loss, CSS shows fallback.

Majors
5. No perf budget; hardwareConcurrency weak signal. Fix: median frame time over first 90 frames > 22ms → fun-lite (bloom off, DPR 1, no Reflector).
6. Reduced motion: time-driven particles still move. Fix: `still` option renders one frozen frame.
7. Post on transparent canvases flattens alpha. Fix: rule — transparent canvases never use post.
8. Transmission on transparent canvas renders dark. Fix: no transmission; fresnel/rim/env.
9. Gerstner height at undisplaced xz is wrong. Fix: fixed-point solve.
10. Bake toDataURL jank + dark fringes. Fix: requestIdleCallback, read in same task, premultipliedAlpha false.
11. Missing alternatives/risks sections. 12. Scope too big for one change: ship per cut.

Nits: Spatter3D shadow camera bounds + 2048 map; list dead CSS after replacing art.
