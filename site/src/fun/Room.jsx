import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { useDream } from './fx.jsx';
import useDialog from '../components/useDialog.js';

/* Behind the door. Clicking a door in the corridor swings it open on its
   hinge and you are standing in the room: the project laid out as a case
   file under one lamp. Closing swings the door shut before the room fades,
   so leaving reads as leaving, not as a popup vanishing. */

const pad = (n) => String(n).padStart(2, '0');
const SWING = [0.65, 0, 0.35, 1];

export default function Room({ p, i, tone, onClose }) {
  const { reduced, lenis } = useDream();
  const ref = useDialog(onClose);
  const room = String(201 + i);
  const id = `inc-room-${i}`;

  // Lenis drives the page scroll; park it while the room is open.
  useEffect(() => {
    const ln = lenis?.current;
    ln?.stop();
    return () => ln?.start();
  }, [lenis]);

  const host = document.querySelector('.inc') || document.body;

  return createPortal(
    <motion.div
      className={`inc-room inc-door--${tone}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.25 } }}
      exit={{ opacity: 0, transition: { delay: reduced ? 0 : 0.6, duration: 0.25 } }}
    >
      <button type="button" className="inc-room__scrim" aria-label="Close the door" tabIndex={-1} onClick={onClose} />
      <div className="inc-room__frame">
        <motion.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          className="inc-room__inside"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: reduced ? 0 : 0.45, duration: 0.35 } }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
        >
          <div className="inc-room__head">
            <span className="inc-mono">Room {room} · {p.role}{p.year ? ` · ${p.year}` : ''}</span>
            <button type="button" className="inc-cbtn inc-cbtn--sm" onClick={onClose}>
              Close the door
            </button>
          </div>

          <h3 id={id} className="inc-room__title">{p.title}</h3>
          {p.sanskrit ? (
            <p className="inc-room__kicker">
              <span lang="sa">{p.sanskrit}</span> <span className="inc-door__meaning">· {p.meaning}</span>
            </p>
          ) : p.kicker && <p className="inc-room__kicker">{p.kicker}</p>}

          <p className="inc-room__summary">{p.summary || p.short}</p>

          {p.stats && (
            <dl className="inc-room__stats">
              {p.stats.map((s) => (
                <div key={s.label}>
                  <dd>{s.value}</dd>
                  <dt>{s.label}</dt>
                </div>
              ))}
            </dl>
          )}

          {p.detail && (
            <ol className="inc-room__clues">
              {p.detail.map((d, n) => (
                <li key={d}>
                  <span className="inc-mono">Exhibit {pad(n + 1)}</span>
                  <p>{d}</p>
                </li>
              ))}
            </ol>
          )}

          <ul className="inc-chips inc-chips--door inc-room__chips">
            {p.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>

          <div className="inc-room__foot">
            {p.link ? (
              <a className="inc-cbtn inc-cbtn--solid" href={p.link} target="_blank" rel="noreferrer">
                Step inside <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <span className="inc-door__locked">Do not disturb</span>
            )}
            <span className="inc-room__note">(you were never here.)</span>
          </div>
        </motion.div>

        {/* The door itself, hinged on the left. It opens away from you. */}
        <motion.div
          className="inc-room__leaf"
          aria-hidden="true"
          initial={{ rotateY: 0 }}
          animate={{ rotateY: -100, transition: { duration: reduced ? 0 : 0.85, ease: SWING, delay: 0.05 } }}
          exit={{ rotateY: 0, transition: { duration: reduced ? 0 : 0.6, ease: SWING } }}
        >
          <div className="inc-door__plaque">
            <span>Room</span>
            <b>{room}</b>
          </div>
          <span className="inc-room__leaf-title">{p.title}</span>
          <span className="inc-door__knob inc-room__knob" />
        </motion.div>
      </div>
    </motion.div>,
    host,
  );
}
