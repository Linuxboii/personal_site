import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { profile } from '../../data.js';
import { useMode } from '../../mode.js';
import { useFonts, useSmoothScroll, useRouteJump, useActiveChapter, useIntro, FunSwitch } from '../kit.jsx';
import SlimeGL from './SlimeGL.jsx';
import { useScore } from '../score.js';
import { Sage, Cave, Status, Naming, Predator, Labyrinth, Harvest, Walpurgis, Founding } from './Chapters.jsx';
import './slime.css';

/* FUN MODE, SLIME CUT — "That time I got reincarnated as a portfolio".
   The same facts as the minimalist site, told as an isekai: a slime wakes in
   a sealed cave, takes a name, builds a town, digs a labyrinth and gets an
   invitation. Great Sage narrates in 《Notice》 brackets; that bracket voice is
   the cut's one signature and appears nowhere it isn't speaking.

   Direction
     Product    Sushanth's portfolio, read as a light-novel status log
     Character  earnest, curious, quietly overpowered
     World      a crystal cave at night, then a town at dawn; light-novel paper
     Moments    the slime itself; the Raphael evolution; the wax-sealed letter
     Signature  Great Sage's 《 》 notices */

const CHAPTERS = [
  { id: 'cave', label: 'Sealed cave' },
  { id: 'status', label: 'Status' },
  { id: 'naming', label: 'Naming' },
  { id: 'predator', label: 'Predator' },
  { id: 'labyrinth', label: 'Labyrinth' },
  { id: 'harvest', label: 'Harvest festival' },
  { id: 'walpurgis', label: 'Walpurgis' },
  { id: 'founding', label: 'Founding festival' },
];
const IDS = CHAPTERS.map((c) => c.id);
const ROUTES = { '/about': 'status', '/skills': 'predator', '/projects': 'labyrinth', '/contact': 'walpurgis' };
const FONTS =
  'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;600&family=Zen+Kaku+Gothic+New:wght@400;500&display=swap';

function Intro({ phase, enter }) {
  if (phase === 'gone') return null;
  const title = 'That time I got reincarnated as a portfolio';
  return (
    <div className={`slm-intro ${phase === 'leaving' ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Slime cut opening">
      <div className="slm-intro__inner">
        <div className="slm-intro__drop" aria-hidden="true"><SlimeGL /></div>
        <Sage kind="Notice" className="slm-intro__sage">Confirming reincarnation… Understood.</Sage>
        <p className="slm-intro__by">A portfolio by {profile.name}</p>
        <h1 className="slm-intro__title">{title}</h1>
        <p className="slm-intro__arcs"><span>Season 1</span><span>Season 2</span><span>Season 3</span></p>
        <div className="slm-actions slm-actions--center slm-intro__go">
          <button type="button" className="slm-btn slm-btn--solid" onClick={() => enter(true)} autoFocus>Open your eyes <span className="slm-btn__k">with sound</span></button>
          <button type="button" className="slm-btn" onClick={() => enter(false)}>Quietly</button>
        </div>
        <FunSwitch current="slime" className="slm-switch slm-intro__switch" />
        <p className="slm-intro__hint">Esc to skip · best with headphones</p>
      </div>
    </div>
  );
}

function Hud({ active, go, onLeave, soundOn, setSound }) {
  const idx = Math.max(0, IDS.indexOf(active));
  return (
    <header className="slm-hud no-print">
      <button type="button" className="slm-hud__id" onClick={() => go('cave')} aria-label="Back to the top">
        <span className="slm-hud__dot" aria-hidden="true" />
        <span className="slm-hud__name">{profile.name}</span>
        <span className="slm-hud__ch">{CHAPTERS[idx].label}</span>
      </button>
      <nav className="slm-rail" aria-label="Chapters">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className={`slm-rail__stop ${i === idx ? 'is-on' : ''} ${i < idx ? 'is-past' : ''}`}
            onClick={() => go(c.id)}
            aria-current={i === idx ? 'true' : undefined}
          >
            <span className="slm-rail__tick" aria-hidden="true" />
            <span className="slm-rail__label">{c.label}</span>
          </button>
        ))}
      </nav>
      <div className="slm-hud__right">
        <button type="button" className={`slm-snd ${soundOn ? 'is-on' : ''}`} aria-pressed={soundOn} onClick={() => setSound(!soundOn)}>
          <span className="slm-snd__eq" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="slm-snd__t">{soundOn ? 'Sound on' : 'Sound off'}</span>
        </button>
        <button type="button" className="slm-btn slm-btn--sm slm-hud__leave" onClick={onLeave}>Leave</button>
      </div>
    </header>
  );
}

/* Great Sage announces every chapter you enter, then goes quiet. */
function useToast() {
  const [toast, setToast] = useState(null);
  const t = useRef(0);
  const say = useCallback((kind, text, ms = 2600) => {
    clearTimeout(t.current);
    setToast({ kind, text, k: Date.now() });
    t.current = setTimeout(() => setToast(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(t.current), []);
  return [toast, say];
}

export default function Slime() {
  const reduced = !!useReducedMotion();
  const { toggleFun } = useMode();
  useFonts('slm-fonts', FONTS);
  const { lenis, go } = useSmoothScroll(reduced, 'slm', { firstId: 'cave' });
  const [phase, enterIntro] = useIntro('slm-intro-seen', 1100, lenis);
  const [soundOn, setSound] = useScore('slime');
  const enter = (withSound) => { if (withSound === true) setSound(true); enterIntro(); };
  useRouteJump(ROUTES, go);
  const active = useActiveChapter(IDS, 'slm');
  const [toast, say] = useToast();
  const [leaving, setLeaving] = useState(false);
  const prevActive = useRef(IDS[0]);
  const leaveTimer = useRef(0);

  useEffect(() => {
    if (prevActive.current === active) return;
    prevActive.current = active;
    const c = CHAPTERS.find((x) => x.id === active);
    if (c) say('Notice', `Entering: ${c.label}.`, 2000);
  }, [active, say]);

  const leave = () => {
    if (leaving) return;
    setSound(false);
    if (reduced) { toggleFun(); return; }
    setLeaving(true);
    leaveTimer.current = setTimeout(toggleFun, 900);
  };
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  // Hand focus to the page once the opening goes.
  useEffect(() => {
    if (phase === 'leaving') document.getElementById('slm-main')?.focus({ preventScroll: true });
  }, [phase]);
  const cook = () => say('Warning', 'Shion’s cooking detected. Poison resistance recommended before consumption.', 3600);

  return (
    <div className={`slm slm--${active} ${reduced ? 'slm--still' : ''}`}>
      <Intro phase={phase} enter={enter} />
      {phase === 'gone' && <a className="slm-skip" href="#slm-walpurgis" onClick={(e) => { e.preventDefault(); go('walpurgis'); }}>Skip to contact</a>}
      <Hud active={active} go={go} onLeave={leave} soundOn={soundOn} setSound={setSound} />
      <main id="slm-main" tabIndex={-1} style={{ outline: 'none' }}>
        <Cave go={go} reduced={reduced} />
        <Status />
        <Naming reduced={reduced} />
        <Predator reduced={reduced} />
        <Labyrinth />
        <Harvest reduced={reduced} />
        <Walpurgis reduced={reduced} />
      </main>
      <Founding onLeave={leave} onCook={cook} current="slime" />
      <div className="slm-toast-slot" role="status" aria-live="polite">
        {toast && <Sage key={toast.k} kind={toast.kind} className="slm-toast">{toast.text}</Sage>}
      </div>
      <div className={`slm-exit ${leaving ? 'is-on' : ''}`} aria-hidden="true" />
    </div>
  );
}
