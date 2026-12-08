# Goldfish review — implementation readiness (fun-3d-spec.md)

1. Blocker: reduced-mode useT returns numbers, not MotionValues. Fix: pieces take raw scrollYProgress + reduced flag and re-apply ranges inside.
2. Blocker: context count (same as design review #3). Fix: lazy create/release in useGL.
3. Major: Fortress peaks have no scroll driver; SeaGL boatX is a vw string and label is a child of .dex-sea__boat. Fix: Peaks own scroll target; SeaGL takes raw progress, DOM boat span kept as label carrier with art hidden.
4. Major: Reflector custom shader must keep color/tDiffuse/textureMatrix; no fog/lights; fixed RT size. Fix: write fog/puddles/lamps into it, resize RT, off in lite.
5. Major: threshold 0.9 blooms snow/bone/white glaze. Fix: threshold ~1.1, emitters x4–8.
6. Spec/code naming drift (normalTex, envFrom(scene)). 7. Lite read once: disable bloom on event.
8. No CSS change list. 9. data-gl=on set before first frame. Fix: set after first frame; sibling rule hides fallback.
10. three 0.160 APIs all exist (Reflector shader option, UnrealBloomPass, OutputPass, RoomEnvironment(renderer), anisotropy, iridescence).
11. Acceptance thin: per-chapter checks, reduced, lite, no-WebGL, context count.
