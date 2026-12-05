import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { PageShell } from '../components/Section.jsx';
import { projects } from '../data.js';
import { StaggerGroup, StaggerItem } from '../components/Reveal.jsx';
import useDialog from '../components/useDialog.js';
import { useMode } from '../mode.js';

const meta = [
  { label: 'Projects', value: `${projects.length} listed` },
  { label: 'Products', value: 'OncoLens · Mula Map · Consensus Engine · Gatecheck · Speak · Mantrana · Baaki · Lekha Khata' },
  { label: 'Focus', value: 'AI automation · Security' },
];

const EASE = [0.22, 1, 0.36, 1];
const pad = (n) => String(n).padStart(2, '0');

/* Every project is the same square tile — the grid reads as one block of
   equal panels rather than a ranked column of long cards. The copy is clamped
   to the space it has. Clicking anywhere on the tile opens the full entry;
   the arrow still goes straight to the live product. */
function Tile({ p, i, onOpen, morph }) {
  const shown = p.stack.slice(0, 3);
  const rest = p.stack.length - shown.length;

  return (
    <StaggerItem index={i} className="mx-tile w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)]">
      <motion.article
        layoutId={morph ? `pj-${p.title}` : undefined}
        transition={{ duration: 0.45, ease: EASE }}
        style={{ borderRadius: 12 }}
        className="pj-tile group relative flex aspect-square cursor-pointer flex-col overflow-hidden rounded-xl border border-line p-6 transition-colors hover:border-ink/40 focus-within:border-ink sm:p-7"
      >
        <div className="flex items-baseline justify-between gap-3">
          <p className="eyebrow">{p.role}</p>
          {p.year && <span className="font-mono text-xs text-muted">{p.year}</span>}
        </div>

        <h2 className="mt-4 line-clamp-2 font-display text-2xl font-semibold leading-tight">
          {/* Stretched over the whole tile, so the tile is one big button. */}
          <button
            type="button"
            onClick={() => onOpen(i)}
            aria-haspopup="dialog"
            aria-label={`${p.title}: read more`}
            className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {p.title}
          </button>
        </h2>

        {p.sanskrit ? (
          <p className="mt-2 line-clamp-2 font-display text-[15px] leading-snug text-accent">
            <span lang="sa">{p.sanskrit}</span>
            <span className="text-muted"> · {p.meaning}</span>
          </p>
        ) : p.kicker && (
          <p className="mt-2 line-clamp-2 font-display text-[15px] leading-snug text-accent">{p.kicker}</p>
        )}

        <p className={`mt-3 text-sm leading-relaxed text-ink/80 ${p.kicker || p.sanskrit ? 'line-clamp-3' : 'line-clamp-4'}`}>
          {p.short || p.summary}
        </p>

        <div className="mt-auto flex items-end justify-between gap-4 pt-5">
          <ul className="flex flex-wrap gap-1.5">
            {shown.map((s) => (
              <li key={s} className="chip">{s}</li>
            ))}
            {rest > 0 && <li className="chip">+{rest}</li>}
          </ul>

          <span className="pj-more font-mono text-xs text-muted opacity-0 transition-opacity group-hover:opacity-100 max-sm:hidden" aria-hidden="true">
            Read more
          </span>

          {p.link && (
            <a
              href={p.link}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${p.title}`}
              className="relative z-10 shrink-0 rounded-full border border-line p-2 text-muted transition-colors hover:border-ink hover:text-ink"
            >
              <ArrowUpRight size={16} />
            </a>
          )}
        </div>
      </motion.article>
    </StaggerItem>
  );
}

/* ---------------------------------------------------------------- min ---
   Quiet and editorial: the tile itself grows into a sheet, same radius and
   hairline, so it reads as the card opening rather than a popup arriving. */
function Sheet({ p, i, onClose }) {
  const ref = useDialog(onClose);
  const reduce = useReducedMotion();
  const id = `pj-sheet-${i}`;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-ink/25"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <motion.article
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        layoutId={reduce ? undefined : `pj-${p.title}`}
        transition={{ duration: 0.45, ease: EASE }}
        style={{ borderRadius: 12 }}
        className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden border border-line bg-canvas text-ink"
      >
        <motion.div
          className="overflow-y-auto overscroll-contain p-6 sm:p-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.2, duration: 0.25 } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="eyebrow">
              {p.role}
              {p.year && <span> · {p.year}</span>}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full border border-line p-2 text-muted transition-colors hover:border-ink hover:text-ink"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <h2 id={id} className="mt-6 font-display text-4xl font-semibold leading-[1.05] sm:text-5xl">{p.title}</h2>
          {p.sanskrit ? (
            <p className="mt-3 font-display text-lg text-accent">
              <span lang="sa">{p.sanskrit}</span>
              <span className="text-muted"> · {p.meaning}</span>
            </p>
          ) : p.kicker && <p className="mt-3 font-display text-lg text-accent">{p.kicker}</p>}

          <p className="mt-6 max-w-[62ch] text-[15px] leading-relaxed text-ink/80">{p.summary || p.short}</p>

          {p.stats && (
            <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-line py-5">
              {p.stats.map((s) => (
                <div key={s.label}>
                  <dd className="font-display text-2xl font-medium tabular-nums sm:text-3xl">{s.value}</dd>
                  <dt className="mt-1 font-mono text-xs text-muted">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}

          {p.detail && (
            <ol className="mt-8 space-y-3 text-sm leading-relaxed">
              {p.detail.map((d, n) => (
                <li key={d} className="flex gap-4">
                  <span className="w-6 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-muted">{pad(n + 1)}</span>
                  <span className="text-ink/85">{d}</span>
                </li>
              ))}
            </ol>
          )}

          <ul className="mt-8 flex flex-wrap gap-1.5">
            {p.stack.map((s) => (
              <li key={s} className="chip">{s}</li>
            ))}
          </ul>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
            {p.link ? (
              <a
                href={p.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent"
              >
                Open {p.title} <ArrowUpRight size={16} />
              </a>
            ) : (
              <span className="font-mono text-xs text-muted">Not public</span>
            )}
            <span className="font-mono text-xs text-muted max-sm:hidden">
              <kbd className="mr-1.5 rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink">Esc</kbd>
              to close
            </span>
          </div>
        </motion.div>
      </motion.article>
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------------------- max ---
   Broadsheet: the entry runs as its own front page. It takes the fill of the
   tile it came from (block, accent or paper), wipes down like a plate coming
   off the press, and sets the summary in columns under a drop cap. Thick
   rules, scale contrast, no shadows, no tilt. */
function Broadsheet({ p, i, onClose }) {
  const ref = useDialog(onClose);
  const reduce = useReducedMotion();
  const id = `bs-title-${i}`;
  const fill = i % 4 === 0 ? 'block' : i % 4 === 2 ? 'accent' : 'paper';
  const stand = p.sanskrit ? `${p.sanskrit} · ${p.meaning}` : p.kicker;

  return createPortal(
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      className={`bs bs--${fill}`}
      initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 0 100% 0)' }}
      animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0 0% 0)' }}
      exit={reduce ? { opacity: 0 } : { clipPath: 'inset(100% 0 0 0)' }}
      transition={{ duration: reduce ? 0.15 : 0.6, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="bs__inner">
        <header className="bs__mast">
          <span>Selected work</span>
          <span className="bs__mast-mid">
            No. {pad(i + 1)} of {projects.length}
          </span>
          <button type="button" className="bs__close" onClick={onClose} data-autofocus>
            Close <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <p className="bs__kicker">
          {p.role}
          {p.year && <> · {p.year}</>}
        </p>
        <motion.h2
          id={id}
          className="bs__title"
          initial={reduce ? false : { y: '0.4em', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: reduce ? 0 : 0.35, duration: 0.5, ease: EASE }}
        >
          {p.title}
        </motion.h2>
        {stand && (
          <p className="bs__stand" lang={p.sanskrit ? 'sa' : undefined}>
            {stand}
          </p>
        )}

        {p.stats && (
          <dl className="bs__stats">
            {p.stats.map((s) => (
              <div key={s.label}>
                <dd>{s.value}</dd>
                <dt>{s.label}</dt>
              </div>
            ))}
          </dl>
        )}

        <div className={`bs__body ${p.detail ? '' : 'bs__body--solo'}`}>
          <p className="bs__lede">{p.summary || p.short}</p>
          {p.detail && (
            <ol className="bs__points">
              {p.detail.map((d, n) => (
                <li key={d}>
                  <b>{pad(n + 1)}</b>
                  <span>{d}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="bs__foot">
          <p className="bs__stack">{p.stack.join(' / ')}</p>
          {p.link ? (
            <a className="bs__go" href={p.link} target="_blank" rel="noreferrer">
              Open {p.title} <ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            <span className="bs__off">Off the record</span>
          )}
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}

export default function Projects() {
  const { mode } = useMode();
  const [open, setOpen] = useState(null);
  const reduce = useReducedMotion();
  const max = mode === 'max';
  const p = open === null ? null : projects[open];

  return (
    <PageShell
      eyebrow="Projects"
      title="Selected work."
      lede="A mix of AvlokAI products, AI automation builds, and cybersecurity labs. Client projects are anonymized or omitted; everything below is mine to talk about."
      meta={meta}
    >
      {/* flex-wrap rather than grid: a last row that does not fill centers
          itself instead of hanging off the left edge. */}
      <StaggerGroup className="flex flex-wrap justify-center gap-6" stagger={0.06}>
        {projects.map((pr, i) => (
          <Tile key={pr.title} p={pr} i={i} onOpen={setOpen} morph={!max && !reduce} />
        ))}
      </StaggerGroup>

      <AnimatePresence>
        {p && (max
          ? <Broadsheet key={`bs-${open}`} p={p} i={open} onClose={() => setOpen(null)} />
          : <Sheet key={`sh-${open}`} p={p} i={open} onClose={() => setOpen(null)} />)}
      </AnimatePresence>
    </PageShell>
  );
}
