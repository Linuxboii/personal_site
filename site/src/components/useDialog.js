import { useEffect, useRef } from 'react';

/* Shared behaviour for the expanded project views in every mode. Each mode
   draws its own dialog; this keeps the boring parts identical across them:
   Esc closes, Tab stays inside, focus lands on the first control and goes
   back to the tile that opened it, and the page underneath stops scrolling. */

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function useDialog(onClose, { lockScroll = true } = {}) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    if (lockScroll) root.style.overflow = 'hidden';

    // Wait a frame so the dialog is in the DOM before focusing into it.
    const raf = requestAnimationFrame(() => {
      const first = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector(FOCUSABLE);
      first?.focus({ preventScroll: true });
    });

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      if (lockScroll) root.style.overflow = prevOverflow;
      if (opener && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    };
  }, [lockScroll]);

  return ref;
}
