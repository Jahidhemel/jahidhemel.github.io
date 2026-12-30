import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Products I support: one endless row. It drifts on its own, runs faster
// while the page scrolls, turns round when you scroll back up, and eases to
// a stop under the pointer so a card can be read and clicked.
export function mountAppsRail({ reduced }: { reduced: boolean }) {
  const rail = document.getElementById('appsRail');
  const track = document.getElementById('appsTrack');
  if (!rail || !track) return;
  if (reduced) { rail.closest('.apps')?.classList.add('is-static'); return; }

  // A second copy so the row never runs out. Copies are hidden from screen
  // readers and the tab order.
  const originals = Array.from(track.children) as HTMLElement[];
  originals.forEach((li) => {
    const c = li.cloneNode(true) as HTMLElement;
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
    track.appendChild(c);
  });

  let setW = 0;
  const measure = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setW = originals.reduce((w, li) => w + li.offsetWidth, 0) + gap * originals.length;
  };
  measure();
  window.addEventListener('resize', measure);

  // Start with the first card lined up with the page text, so the row opens
  // on MultiVariants rather than half-way through a card.
  const lead = () => {
    const wrap = rail.closest('.wrap') as HTMLElement | null;
    const left = wrap ? wrap.getBoundingClientRect().left + parseFloat(getComputedStyle(wrap).paddingLeft) : 0;
    return left - setW;
  };

  const BASE = 38;           // px per second at rest
  let x = lead(), dir = 1, boost = 0, speed = 1, target = 1, visible = false;

  ScrollTrigger.create({
    trigger: rail, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => { visible = self.isActive; },
    onUpdate: (self) => {
      dir = self.direction;
      boost = Math.min(14, Math.abs(self.getVelocity()) / 120);
    },
  });
  rail.addEventListener('pointerenter', () => { target = 0; });
  rail.addEventListener('pointerleave', () => { target = 1; });
  rail.addEventListener('focusin', () => { target = 0; });
  rail.addEventListener('focusout', () => { target = 1; });

  gsap.ticker.add((_t, dtMs) => {
    if (!visible || !setW) return;
    if (speed === 0 && target === 0) return;
    const dt = Math.min(0.05, dtMs / 1000);
    speed += (target - speed) * Math.min(1, dt * 5);
    if (target === 0 && speed < 0.02) speed = 0;
    boost *= Math.pow(0.04, dt); // scroll kick fades in under a second
    x -= dir * (BASE + BASE * boost) * speed * dt;
    if (x <= -setW) x += setW;
    if (x > 0) x -= setW;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });
}
