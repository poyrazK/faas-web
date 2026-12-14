import { useEffect, useRef, useState } from 'react';

type Field = typeof import('./liquid-field');

// The stills are the first frame of the Gregale shader, rendered at phone
// and desktop aspect ratios. Only a hover-capable pointer can push the light.
export function HeroLight() {
  const host = useRef<HTMLDivElement>(null);
  const [field, setField] = useState<Field>();

  useEffect(() => {
    const motion = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    let visible = false;
    let disposed = false;
    let cancel: (() => void) | undefined;
    const sync = () => {
      cancel?.();
      if (!motion.matches) {
        setField(undefined);
        return;
      }
      if (!visible) return;
      const load = () => {
        void import('./liquid-field')
          .then((module) => {
            if (!disposed && motion.matches && visible) setField(module);
          })
          .catch(() => {
            // A missing optional chunk should leave the static light in place.
          });
      };
      if (window.requestIdleCallback) {
        const idle = window.requestIdleCallback(load);
        cancel = () => window.cancelIdleCallback(idle);
      } else {
        const frame = window.requestAnimationFrame(load);
        cancel = () => window.cancelAnimationFrame(frame);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(host.current!);
    motion.addEventListener('change', sync);
    return () => {
      disposed = true;
      cancel?.();
      observer.disconnect();
      motion.removeEventListener('change', sync);
    };
  }, []);

  return (
    <div
      ref={host}
      aria-hidden="true"
      data-beam-field
      className="pointer-events-none absolute inset-0 bg-[url('/light-mobile.webp')] bg-size-[100%_100%] sm:bg-[url('/light-desktop.webp')]"
      style={{ maskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)' }}
    >
      {field && <field.LiquidField params={field.LIQUID_PRESETS.gregale} />}
    </div>
  );
}
