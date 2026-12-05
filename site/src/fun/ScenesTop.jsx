import { useMemo, useRef } from 'react';
import { motion, useScroll, useTransform, transform } from 'framer-motion';
import { profile, facts, projects, services, education } from '../data.js';
import { Chars, Pop, Flap, Weather, useDream } from './fx.jsx';
import { Skyline, Maze, rng } from './art.jsx';
import CityFold from './gl/CityFold.jsx';
import TotemGL from './gl/TotemGL.jsx';

const featured = projects.filter((p) => p.featured);

/* ---------------------------------------------------------------- SHARED */
export function Label({ children, className = '' }) {
  return <p className={`inc-label ${className}`}>{children}</p>;
}

/* Every scene opens on a screenplay slug line: where we are, and how fast
   time runs down here. */
export function LevelTag({ n, name, factor, slug }) {
  return (
    <p className="inc-slug">
      <span className="inc-slug__scene">{slug || name}</span>
      <span className="inc-slug__rule" aria-hidden="true" />
      <span className="inc-slug__lvl">
        {n === '00' || n === '↑' ? name : `Level ${n} · ${name}`}
        {factor && <span className="inc-slug__x"> · time ×{factor}</span>}
      </span>
    </p>
  );
}

/* A screenplay parenthetical: the direction in the margin. */
export function Hand({ children, className = '' }) {
  return <p className={`inc-paren ${className}`}>({children})</p>;
}

/* Function-form useTransform on purpose: framer can hand plain array maps
   to native ScrollTimeline, whose range drifts from ours on sticky stages.
   A JS mapper keeps every scene frame-exact. */
export function useT(reduced, value, input, output, still) {
  const map = useMemo(() => transform(input, output), [input.join(), output.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useTransform(value, (x) => map(x));
  return reduced ? still : v;
}

/* ================================================================ REALITY */
export function Reality() {
  const ref = useRef(null);
  const { go, reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const copyOp = useT(reduced, p, [0, 0.1, 0.22], [1, 1, 0], 1);
  const copyY = useT(reduced, p, [0, 0.22], [0, -70], 0);
  const b1 = useT(reduced, p, [0.26, 0.34, 0.5, 0.58], [0, 1, 1, 0], 0);
  const b1s = useT(reduced, p, [0.26, 0.58], [1.04, 0.98], 1);
  const b2 = useT(reduced, p, [0.64, 0.72, 0.9, 1], [0, 1, 1, 0], 0);
  const factsOp = useT(reduced, p, [0, 0.14, 0.22], [1, 1, 0], 1);

  const [first, ...rest] = profile.name.split(' ');

  return (
    <section id="inc-real" ref={ref} className={`inc-scene inc-real ${reduced ? 'is-still' : ''}`} aria-label="Reality — home">
      <div className="inc-real__stage">
        <CityFold progress={reduced ? null : p} className="inc-real__gl" />
        <div className="inc-real__scrim" aria-hidden="true" />

        <motion.div className="inc-real__copy" style={{ opacity: copyOp, y: copyY }}>
          <LevelTag slug="Ext. Hyderabad — night" n="00" name="Reality" />
          <h1 className="inc-real__name">
            <span className="inc-real__line">{first}</span>
            <span className="inc-real__line inc-real__line--b">{rest.join(' ')}</span>
          </h1>
          <p className="inc-real__role">
            <span>Founder, AvlokAI</span>
            <span aria-hidden="true">/</span>
            <span>AI automation for CA &amp; accounting firms</span>
            <span aria-hidden="true">/</span>
            <span>Cybersecurity practitioner</span>
          </p>
          <p className="inc-real__pitch">{profile.pitch}</p>
          <div className="inc-actions">
            <button type="button" className="inc-cbtn inc-cbtn--solid" onClick={() => go('hall')}>
              See selected work <span aria-hidden="true">→</span>
            </button>
            <button type="button" className="inc-cbtn" onClick={() => go('limbo')}>
              Get in touch
            </button>
          </div>
        </motion.div>

        <motion.div className="inc-real__totem" style={{ opacity: copyOp }}>
          <TotemGL />
          <p className="inc-real__totem-note">
            <span>Totem</span>
            <span>Still spinning</span>
          </p>
        </motion.div>

        <motion.div className="inc-real__beat" style={{ opacity: b1, scale: b1s }} aria-hidden="true">
          <span className="inc-real__beat-big">The city folds.</span>
          <span className="inc-paren">(the street bends up, then over your head. keep scrolling.)</span>
        </motion.div>
        <motion.div className="inc-real__beat" style={{ opacity: b2 }} aria-hidden="true">
          <span className="inc-real__beat-big inc-real__beat-big--sm">Nothing here is real.<br />Everything here is true.</span>
        </motion.div>

        <motion.dl className="inc-real__facts" style={{ opacity: factsOp }}>
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </motion.dl>

        <button type="button" className="inc-real__cue" onClick={() => go('brief')}>
          <span>Scroll to go under</span>
          <span className="inc-real__cue-line" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/* ================================================================ DEBRIS */
/* The café moment: an explosion stopped dead. Shards of glass hang in the
   air and drift, slowly, as you move. */
function Shard({ s, p }) {
  const y = useTransform(p, [0, 1], [s.depth * 260, -s.depth * 420]);
  const r = useTransform(p, [0, 1], [s.rot, s.rot + s.spin]);
  return (
    <motion.span
      className={`inc-shard inc-shard--${s.kind}`}
      style={{
        left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size * s.ar,
        y, rotate: r, clipPath: s.clip, '--d': s.depth, opacity: 0.18 + s.depth * 0.5,
        filter: s.depth < 0.45 ? `blur(${((0.45 - s.depth) * 6).toFixed(1)}px)` : undefined,
        zIndex: s.depth > 0.85 ? 3 : 0,
      }}
    />
  );
}

const KINDS = ['glass', 'glass', 'glass', 'dust', 'dark'];
export function Debris({ count = 30, seed = 3, kinds = KINDS }) {
  const ref = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const shards = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => {
      const n = 3 + Math.floor(r() * 3);
      const pts = Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + r() * 0.8;
        const rad = 30 + r() * 20;
        return `${50 + Math.cos(ang) * rad}% ${50 + Math.sin(ang) * rad}%`;
      });
      return {
        x: r() * 100, y: r() * 100, size: 8 + r() * 46, ar: 0.5 + r(), depth: 0.15 + r() * 0.95,
        rot: r() * 360, spin: (r() - 0.5) * 80, clip: `polygon(${pts.join(',')})`,
        kind: kinds[Math.floor(r() * kinds.length)],
      };
    });
  }, [count, seed, kinds]);

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--mx', (e.clientX / window.innerWidth - 0.5).toFixed(3));
    el.style.setProperty('--my', (e.clientY / window.innerHeight - 0.5).toFixed(3));
  };

  return (
    <div ref={ref} className="inc-debris" aria-hidden="true" onPointerMove={onMove}>
      {!reduced && shards.map((s, i) => <Shard key={i} s={s} p={p} />)}
    </div>
  );
}

/* =============================================================== BRIEFING */
/* How the work is run, told as the rules every dream job lives by. */
const rules = [
  {
    rule: 'Never build from memory.',
    body: 'Every engagement starts with a process map of how the firm actually works, drawn in week one, before a line of code.',
  },
  {
    rule: 'Know whose dream it is.',
    body: "Everything is deployed into the client's own accounts and API keys. The firm owns the build, the data and the keys.",
  },
  {
    rule: "Don't go too deep.",
    body: 'Fixed price against a written scope. Milestone billing: scope, build, handover. An optional monthly retainer after handover.',
  },
  {
    rule: 'Synchronise the kick.',
    body: 'No go-lives in the run-up to GST, TDS or ITR due dates. Changes land when the practice can absorb them.',
  },
  {
    rule: 'Keep a totem.',
    body: 'Assistants cite the exact passage they answered from. Anything uncertain goes to a partner instead of becoming a guess.',
  },
  {
    rule: 'Always leave a way out.',
    body: 'Logged, documented, security-reviewed and handed over. Official WhatsApp API only, opt-outs honoured, no bulk spam.',
  },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const LAYER_X = ['×20', '×400', '×8,000'];

/* Three stacked planes seen edge-on; the active layer is lit. */
function Layers({ active }) {
  return (
    <div className="inc-layers" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`inc-layers__plane ${i === active ? 'is-on' : ''}`} style={{ '--i': i }} />
      ))}
    </div>
  );
}

export function Briefing() {
  const { go } = useDream();

  return (
    <section id="inc-brief" className="inc-scene inc-brief" aria-label="The briefing — shipping now, services and how I work">
      <div className="inc-brief__spot" aria-hidden="true" />
      <Debris />
      <div className="inc-wrap">
        <div className="inc-head">
          <div>
            <LevelTag slug="Int. Warehouse — day" n="00" name="The briefing" />
            <Label>Shipping now</Label>
            <Chars text="The job." className="inc-h2" />
            <Hand>three products, all in production. this is what the team is here for.</Hand>
          </div>
          <button type="button" className="inc-link" onClick={() => go('hall')}>All projects →</button>
        </div>

        <div className="inc-board">
          {featured.map((pr, i) => (
            <Pop key={pr.title} className="inc-dossier" delay={i * 110}>
              <div className="inc-dossier__top">
                <span className="inc-dossier__file">File 0{i + 1}</span>
                <span className="inc-dossier__stamp">Target</span>
                <span className="inc-mono">{pr.year}</span>
              </div>
              <h3 className="inc-h3">{pr.title}</h3>
              <p className="inc-dossier__kicker">{pr.kicker}</p>
              <p className="inc-dossier__summary">{pr.summary}</p>
              <ul className="inc-ticks">
                {pr.detail.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <ul className="inc-chips">
                {pr.stack.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <a className="inc-cbtn inc-cbtn--sm" href={pr.link} target="_blank" rel="noreferrer">
                Open {pr.title} <span aria-hidden="true">↗</span>
              </a>
            </Pop>
          ))}
        </div>

        <div className="inc-head inc-head--plan">
          <div>
            <Label>What I do</Label>
            <Chars text="The plan." className="inc-h2" />
            <Hand>three layers. each one goes deeper than the last.</Hand>
          </div>
          <button type="button" className="inc-link" onClick={() => go('l2')}>The crew →</button>
        </div>
        <div className="inc-plan">
          {services.map((s, i) => (
            <Pop key={s.title} className="inc-plan__layer" delay={i * 120}>
              <Layers active={i} />
              <p className="inc-plan__n">
                <span>Layer 0{i + 1}</span>
                <span>Time {LAYER_X[i]}</span>
              </p>
              <h3 className="inc-h3">{s.title}</h3>
              <p>{s.body}</p>
            </Pop>
          ))}
        </div>

        <div className="inc-head inc-head--plan">
          <div>
            <Label>How I work</Label>
            <Chars text="The rules." className="inc-h2" />
            <Hand>every job runs on them. break one and the whole thing collapses.</Hand>
          </div>
        </div>
        <ol className="inc-rules">
          {rules.map((r, i) => (
            <Pop as="li" key={r.rule} className="inc-rule" delay={(i % 3) * 100}>
              <span className="inc-rule__n" aria-hidden="true">{ROMAN[i]}</span>
              <h3 className="inc-rule__t">{r.rule}</h3>
              <p>{r.body}</p>
            </Pop>
          ))}
        </ol>

        <Pop className="inc-cta">
          <p className="inc-cta__q">Have a workflow that feels like it should be automated? It probably can be.</p>
          <button type="button" className="inc-cbtn inc-cbtn--solid" onClick={() => go('limbo')}>
            Start a conversation <span aria-hidden="true">↗</span>
          </button>
        </Pop>
      </div>
    </section>
  );
}

/* =================================================================== DIVE */
/* Sedation. A countdown, the maze drawing itself, and the arithmetic of
   time down there: each level runs twenty times faster than the one above. */
const dilation = [
  { k: 'Reality', v: '10 hours' },
  { k: 'Level 01', v: '8 days' },
  { k: 'Level 02', v: '5½ months' },
  { k: 'Level 03', v: '9 years' },
  { k: 'Limbo', v: 'unmeasured' },
];

export function Dive() {
  const ref = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const draw = useT(reduced, p, [0.02, 0.45], [1, 0], 0);
  const scale = useT(reduced, p, [0.45, 1], [0.8, 14], 1);
  const rot = useT(reduced, p, [0, 1], [0, 120], 0);
  const n3 = useT(reduced, p, [0.02, 0.06, 0.13, 0.16], [0, 1, 1, 0], 0);
  const n2 = useT(reduced, p, [0.16, 0.2, 0.27, 0.3], [0, 1, 1, 0], 0);
  const n1 = useT(reduced, p, [0.3, 0.34, 0.41, 0.44], [0, 1, 1, 0], 0);
  const c2 = useT(reduced, p, [0.46, 0.52, 0.66, 0.72], [0, 1, 1, 0], 0);
  const c3 = useT(reduced, p, [0.76, 0.86, 1], [0, 1, 1], 1);
  const c3s = useT(reduced, p, [0.76, 0.92], [1.12, 1], 1);
  const ls = useT(reduced, p, [0.45, 1], [1, 0.4], 1);

  return (
    <section ref={ref} className={`inc-dive ${reduced ? 'is-still' : ''}`} aria-label="Going under">
      <div className="inc-dive__stage">
        <motion.div className="inc-dive__maze" style={{ scale, rotate: rot, '--draw': draw }} aria-hidden="true">
          <Maze rings={14} seed={5} stroke="#b9c6d0" />
        </motion.div>
        <motion.div className="inc-dive__glow" style={{ opacity: ls }} aria-hidden="true" />
        <div className="inc-dive__captions">
          <motion.span className="inc-dive__num" style={{ opacity: n3 }} aria-hidden="true">3</motion.span>
          <motion.span className="inc-dive__num" style={{ opacity: n2 }} aria-hidden="true">2</motion.span>
          <motion.span className="inc-dive__num" style={{ opacity: n1 }} aria-hidden="true">1</motion.span>
          <motion.div className="inc-dive__c" style={{ opacity: c2 }}>
            <p className="inc-dive__line">Down here, a minute stretches into an hour.</p>
            <dl className="inc-dilation">
              {dilation.map((d) => (
                <div key={d.k}>
                  <dt>{d.k}</dt>
                  <dd>{d.v}</dd>
                </div>
              ))}
            </dl>
            <p className="inc-dive__fine">Each level runs twenty times faster than the one above it.</p>
          </motion.div>
          <motion.div className="inc-dive__c inc-dive__c--big" style={{ opacity: c3, scale: c3s }}>
            <span className="inc-dive__lvl">Level 01</span>
            <span className="inc-dive__name">The City</span>
            <span className="inc-paren">(it is raining. it is always raining.)</span>
          </motion.div>
        </div>
        <p className="inc-dive__sedation" aria-hidden="true">Sedation · counting down</p>
      </div>
    </section>
  );
}

/* ================================================================== CITY */
const aboutMeta = [
  { label: 'Based', value: profile.location },
  { label: 'Studying', value: 'B.Sc Cognitive Systems, Loyola Academy' },
  { label: 'Practices', value: 'AI automation · VAPT · SOC · Forensics' },
];

const bio = [
  {
    k: 'Now',
    t: 'AvlokAI builds the workflows behind Indian CA and accounting practices: WhatsApp document collection, compliance calendars, GSTR-2B and AIS matching, and assistants that answer from the firm’s own SOPs. I handle discovery, scoping, building and delivery directly with each firm.',
  },
  {
    k: 'Products',
    t: 'Alongside client work I ship my own products. Consensus Engine puts an idea in front of twenty independent AI agents and returns twenty scored opinions with reasoning. Gatecheck audits a research manuscript for citation integrity, novelty and patent risk before it goes out the door.',
  },
  {
    k: 'Before',
    t: 'Before AvlokAI, I trained in digital forensics and built a full SOC lab from scratch using Wazuh, Suricata and the ELK stack. That background still shapes how I build: assume things will fail, log everything, and design for observability from day one.',
  },
  {
    k: 'Off hours',
    t: "I'm pursuing a B.Sc in Cognitive Systems at Loyola Academy. Outside of work I debate, anchor cultural events and play CTFs. I placed 2nd at the ABP Infocom CTF in 2025 against 300+ participants.",
  },
];
const TITLE = 'Builder, founder, blue teamer.';

function Mirrors() {
  const ref = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const ry = useT(reduced, p, [0, 1], [-18, 18], 0);
  const rx = useT(reduced, p, [0, 1], [4, -4], 0);
  return (
    <div className="inc-mirror" ref={ref}>
      <motion.div className="inc-mirror__room" style={{ rotateY: ry, rotateX: rx }}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="inc-mirror__frame" style={{ '--i': i }} aria-hidden={i > 0 ? 'true' : undefined}>
            {i === 0 ? (
              <Chars text={TITLE} className="inc-h2 inc-mirror__title" />
            ) : (
              <span className="inc-mirror__echo">{TITLE}</span>
            )}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function City() {
  return (
    <section id="inc-l1" className="inc-scene inc-l1" aria-label="Level 1, the city — about">
      <Weather kind="rain" />
      <div className="inc-l1__lightning" aria-hidden="true" />
      <div className="inc-l1__skyline" aria-hidden="true">
        <div className="inc-l1__far">
          <Skyline seed={8} height={420} litChance={0.12} palette={['#121a23', '#141d27', '#111821']} stroke="none" unlit="#0d141c" lit="#a8895f" />
        </div>
        <Skyline seed={21} height={420} litChance={0.18} palette={['#0b1118', '#0d141c', '#0a1016']} stroke="none" unlit="#0a0f15" lit="#c9a06a" />
      </div>

      <div className="inc-wrap inc-l1__intro">
        <LevelTag slug="Ext. City street — night — rain" n="01" name="The city" factor="20" />
        <Label>About</Label>
        <Mirrors />
        <Hand>two mirrors, facing each other. the title goes on forever.</Hand>
        <p className="inc-lede">
          I'm Sushanth Kasturi, founder of AvlokAI, an AI automation agency for CA and accounting firms. I started in
          cybersecurity and moved into AI because both come from the same instinct: study a system carefully enough to make
          it do what you want.
        </p>
        <dl className="inc-meta">
          {aboutMeta.map((m, i) => (
            <Pop key={m.label} className="inc-meta__item" delay={i * 120}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </Pop>
          ))}
        </dl>
      </div>

      <div className="inc-wrap">
        <div className="inc-bio">
          {bio.map((b, i) => (
            <Pop key={b.k} className="inc-bio__row" delay={(i % 2) * 100}>
              <span className="inc-bio__k">
                <span>0{i + 1}</span>
                {b.k}
              </span>
              <p>{b.t}</p>
            </Pop>
          ))}
        </div>

        <div className="inc-board-flap">
          <div className="inc-board-flap__head">
            <h3 className="inc-board-flap__title">Education</h3>
            <span className="inc-board-flap__sub" aria-hidden="true">Departures · Platform 1</span>
          </div>
          <div className="inc-board-flap__cols" aria-hidden="true">
            <span>Period</span>
            <span>Programme · Institution</span>
            <span>Status</span>
          </div>
          <ol className="inc-board-flap__rows">
            {education.map((e) => (
              <li key={e.title} className="inc-board-flap__row">
                <span className="inc-board-flap__when"><Flap text={e.period} /></span>
                <span className="inc-board-flap__what">
                  <Flap text={e.title} className="inc-flap--title" />
                  <span className="inc-board-flap__org">{e.org}</span>
                </span>
                <span className="inc-board-flap__status" aria-hidden="true">{/2028/.test(e.period) ? 'Boarding' : 'Departed'}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
