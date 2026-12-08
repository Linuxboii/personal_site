import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { profile } from '../../data.js';
import { useMode } from '../../mode.js';
import { useFonts, useSmoothScroll, useRouteJump, useActiveChapter, useIntro, FunSwitch } from '../kit.jsx';
import { Drop } from './art.jsx';
import { useScore } from '../score.js';
import { ColdOpen, Lab, Code, Spatter, Slides, SliceOfLife, Donuts, Tonight } from './Chapters.jsx';
import './dexter.css';

/* FUN MODE, DEXTER CUT — "Tonight's the night".
   The original Showtime series (2006–2013), not the revival. The same facts
   as the minimalist site, told as one day in the life of a very tidy
   forensic analyst: the breakfast-ritual titles, the lab, Harry's Code,
   spatter strung back to its origin, the slide box, the boat, the donuts.

   Kept classy on purpose: nothing here is gore. The show's menace lives in
   restraint, a single red drop on bone white, and a dry narrator.

   Direction
     Product    Sushanth's portfolio, read as a case file narrated by its subject
     Character  precise, wry, composed
     World      a Miami forensics lab at night; bone-white walls, glass slides, a boat at dawn
     Moments    the cold-open ritual; the spatter strings; the slide box
     Signature  one round red drop, used as the bullet, the period, the cursor of the story */

const CHAPTERS = [
  { id: 'open', label: 'Cold open' },
  { id: 'lab', label: 'The lab' },
  { id: 'code', label: 'The Code' },
  { id: 'spatter', label: 'Spatter' },
  { id: 'slides', label: 'The slide box' },
  { id: 'boat', label: 'Slice of Life' },
  { id: 'donuts', label: 'Donuts' },
  { id: 'end', label: 'End of file' },
];
const IDS = CHAPTERS.map((c) => c.id);
const ROUTES = { '/about': 'lab', '/skills': 'spatter', '/projects': 'slides', '/contact': 'donuts' };
const FONTS =
  'https://fonts.googleapis.com/css2?family=Instrument+Serif&family=IBM+Plex+Sans+Condensed:wght@400;500&display=swap';

function Intro({ phase, enter }) {
  if (phase === 'gone') return null;
  return (
    <div className={`dex-intro ${phase === 'leaving' ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Dexter cut opening">
      <div className="dex-intro__inner">
        <p className="dex-intro__by">A portfolio by {profile.name}</p>
        <h1 className="dex-intro__title">
          Tonight’s the <span className="dex-nowrap">night<span className="dex-intro__drop" aria-hidden="true"><Drop size={22} /></span></span>
        </h1>
        <p className="dex-intro__sub">One day in the life of a very tidy analyst. Eight exhibits.</p>
        <div className="dex-actions dex-actions--center dex-intro__go">
          <button type="button" className="dex-btn dex-btn--solid" onClick={() => enter(true)} autoFocus>Open the case <span className="dex-btn__k">with sound</span></button>
          <button type="button" className="dex-btn" onClick={() => enter(false)}>Quietly</button>
        </div>
        <FunSwitch current="dexter" className="dex-switch dex-intro__switch" />
        <p className="dex-intro__hint">Esc to skip · best with headphones</p>
      </div>
    </div>
  );
}

function Hud({ active, go, onLeave, soundOn, setSound }) {
  const idx = Math.max(0, IDS.indexOf(active));
  return (
    <header className="dex-hud no-print">
      <button type="button" className="dex-hud__id" onClick={() => go('open')} aria-label="Back to the top">
        <Drop size={8} className="dex-hud__drop" />
        <span className="dex-hud__name">{profile.name}</span>
        <span className="dex-hud__ch">Exhibit {String(idx + 1).padStart(2, '0')} · {CHAPTERS[idx].label}</span>
      </button>
      <nav className="dex-rail" aria-label="Exhibits">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className={`dex-rail__stop ${i === idx ? 'is-on' : ''} ${i < idx ? 'is-past' : ''}`}
            onClick={() => go(c.id)}
            aria-current={i === idx ? 'true' : undefined}
          >
            <span className="dex-rail__n">{String(i + 1).padStart(2, '0')}</span>
            <span className="dex-rail__label">{c.label}</span>
          </button>
        ))}
      </nav>
      <div className="dex-hud__right">
        <button type="button" className={`dex-snd ${soundOn ? 'is-on' : ''}`} aria-pressed={soundOn} onClick={() => setSound(!soundOn)}>
          <span className="dex-snd__eq" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="dex-snd__t">{soundOn ? 'Sound on' : 'Sound off'}</span>
        </button>
        <button type="button" className="dex-btn dex-btn--sm dex-hud__leave" onClick={onLeave}>Close the case</button>
      </div>
    </header>
  );
}

/* An evidence tag slides in whenever you cross into a new exhibit. */
function useTag() {
  const [tag, setTag] = useState(null);
  const t = useRef(0);
  const show = useCallback((n, label) => {
    clearTimeout(t.current);
    setTag({ n, label, k: Date.now() });
    t.current = setTimeout(() => setTag(null), 2000);
  }, []);
  useEffect(() => () => clearTimeout(t.current), []);
  return [tag, show];
}

export default function Dexter() {
  const reduced = !!useReducedMotion();
  const { toggleFun } = useMode();
  useFonts('dex-fonts', FONTS);
  const { lenis, go } = useSmoothScroll(reduced, 'dex', { firstId: 'open', lerp: 0.085 });
  const [phase, enterIntro] = useIntro('dex-intro-seen', 1100, lenis);
  const [soundOn, setSound] = useScore('dexter');
  const enter = (withSound) => { if (withSound === true) setSound(true); enterIntro(); };
  useRouteJump(ROUTES, go);
  const active = useActiveChapter(IDS, 'dex');
  const [tag, show] = useTag();
  const [leaving, setLeaving] = useState(false);
  const prevActive = useRef(IDS[0]);
  const leaveTimer = useRef(0);

  useEffect(() => {
    if (prevActive.current === active) return;
    prevActive.current = active;
    const i = IDS.indexOf(active);
    if (i >= 0) show(i + 1, CHAPTERS[i].label);
  }, [active, show]);

  const leave = () => {
    if (leaving) return;
    setSound(false);
    if (reduced) { toggleFun(); return; }
    setLeaving(true);
    leaveTimer.current = setTimeout(toggleFun, 1000);
  };
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  // Hand focus to the page once the opening goes.
  useEffect(() => {
    if (phase === 'leaving') document.getElementById('dex-main')?.focus({ preventScroll: true });
  }, [phase]);

  return (
    <div className={`dex dex--${active} ${reduced ? 'dex--still' : ''}`}>
      <Intro phase={phase} enter={enter} />
      {phase === 'gone' && <a className="dex-skip" href="#dex-donuts" onClick={(e) => { e.preventDefault(); go('donuts'); }}>Skip to contact</a>}
      <Hud active={active} go={go} onLeave={leave} soundOn={soundOn} setSound={setSound} />
      <main id="dex-main" tabIndex={-1} style={{ outline: 'none' }}>
        <ColdOpen go={go} reduced={reduced} />
        <Lab reduced={reduced} />
        <Code reduced={reduced} />
        <Spatter reduced={reduced} />
        <Slides reduced={reduced} />
        <SliceOfLife reduced={reduced} />
        <Donuts reduced={reduced} />
      </main>
      <Tonight onLeave={leave} current="dexter" />
      <div className="dex-tag-slot" role="status" aria-live="polite">
        {tag && (
          <p key={tag.k} className="dex-evtag">
            <Drop size={8} className="dex-tag__drop" />
            <span>Exhibit {String(tag.n).padStart(2, '0')}</span>
            <span className="dex-evtag__l">{tag.label}</span>
          </p>
        )}
      </div>
      <div className={`dex-exit ${leaving ? 'is-on' : ''}`} aria-hidden="true"><span><Drop size={28} /></span></div>
    </div>
  );
}
