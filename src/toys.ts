/**
 * The hero "desk": glossy toys for the parts of the job.
 *
 * - Hover (or focus, or tap) a toy: the hero washes into that toy's colour, a
 *   round label follows the pointer, and the line under the desk says how that
 *   part of the job is done.
 * - Hit-testing uses each image's alpha, so a toy only reacts where it is
 *   actually painted, not across its transparent box.
 * - Scrolling out of the hero scatters the toys outward along their own axis,
 *   spinning, and scrolling back gathers them again (it is a function of scroll
 *   position, so reversing is automatic).
 * - Under reduced motion there is no float, parallax or scatter; hover stays.
 */
type Toy = {
  el: HTMLButtonElement;
  img: HTMLImageElement;
  color: string;
  label: string;
  line: string;
  ax: number;
  ay: number;
  depth: number;
  spin: number;
  phase: number;
  lift: number; // eased hover amount, 0..1
  mask?: { w: number; h: number; a: Uint8ClampedArray };
};

const MASK = 96; // alpha mask resolution, plenty for hit-testing

export function mountToys({ reduced }: { reduced: boolean }) {
  const root = document.getElementById('toys');
  const hero = root?.closest<HTMLElement>('.hero');
  const badge = root?.querySelector<HTMLElement>('.toys__badge');
  const lineEl = document.getElementById('toysLine');
  if (!root || !hero || !badge || !lineEl) return;
  if (window.matchMedia('(hover: none)').matches) lineEl.innerHTML = lineEl.innerHTML.replace('Hover a toy', 'Tap a toy');
  const idleLine = lineEl.innerHTML;

  const toys: Toy[] = [...root.querySelectorAll<HTMLButtonElement>('.toy')].map((el) => {
    const [ax, ay] = (el.dataset.axis || '0 0').split(' ').map(Number);
    return {
      el,
      img: el.querySelector('img')!,
      color: el.dataset.color || '#FFB84D',
      label: el.dataset.label || '',
      line: el.dataset.line || '',
      ax, ay,
      depth: Number(el.dataset.depth || 1),
      spin: Number(el.dataset.spin || 0),
      phase: Math.random() * Math.PI * 2,
      lift: 0,
    };
  });

  // Alpha masks, built once each image has loaded.
  for (const t of toys) {
    const build = () => {
      const w = MASK, h = Math.max(1, Math.round((MASK * t.img.naturalHeight) / t.img.naturalWidth));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(t.img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const a = new Uint8ClampedArray(w * h);
      for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
      t.mask = { w, h, a };
    };
    if (t.img.complete && t.img.naturalWidth) build();
    else t.img.addEventListener('load', build, { once: true });
  }

  function hit(x: number, y: number): Toy | null {
    // Later in the DOM paints on top, so test from the end.
    for (let i = toys.length - 1; i >= 0; i--) {
      const t = toys[i];
      const r = t.img.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (!t.mask) return t;
      const u = Math.floor(((x - r.left) / r.width) * t.mask.w);
      const v = Math.floor(((y - r.top) / r.height) * t.mask.h);
      if (t.mask.a[v * t.mask.w + u] > 30) return t;
    }
    return null;
  }

  /* ---------- active toy ---------- */
  let active: Toy | null = null;
  let clearTimer = 0;
  function setActive(t: Toy | null) {
    clearTimeout(clearTimer);
    if (t === active) return;
    active?.el.classList.remove('is-active');
    active = t;
    if (t) {
      t.el.classList.add('is-active');
      root!.classList.add('has-active');
      hero!.classList.add('is-washed');
      hero!.style.setProperty('--wash', t.color);
      badge!.textContent = t.label;
      badge!.classList.add('is-on');
      lineEl!.innerHTML = `<b>${t.label}.</b> ${t.line}`;
    } else {
      root!.classList.remove('has-active');
      hero!.classList.remove('is-washed');
      badge!.classList.remove('is-on');
      lineEl!.innerHTML = idleLine;
    }
  }
  const clearSoon = () => {
    clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => setActive(null), 140);
  };
  function placeBadge(x: number, y: number) {
    const r = root!.getBoundingClientRect();
    badge!.style.setProperty('--bx', `${x - r.left}px`);
    badge!.style.setProperty('--by', `${y - r.top}px`);
  }

  root.addEventListener('pointermove', (e) => {
    const t = hit(e.clientX, e.clientY);
    root.style.cursor = t ? 'pointer' : '';
    placeBadge(e.clientX, e.clientY);
    if (t) setActive(t);
    else if (e.pointerType === 'mouse') clearSoon();
  });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') clearSoon(); });
  // Touch has no hover: a tap picks a toy, a tap on empty space clears.
  root.addEventListener('click', (e) => {
    const t = hit(e.clientX, e.clientY);
    placeBadge(e.clientX, e.clientY);
    setActive(t);
  });
  for (const t of toys) {
    t.el.addEventListener('focus', () => {
      // keyboard: put the label over the toy itself
      const r = t.img.getBoundingClientRect();
      placeBadge(r.left + r.width * 0.5, r.top + r.height * 0.35);
      setActive(t);
    });
    t.el.addEventListener('blur', clearSoon);
  }

  /* ---------- motion ---------- */
  if (reduced) return;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
    tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { tmx = 0; tmy = 0; });

  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) tick();
  }).observe(hero);

  let raf = 0;
  const t0 = performance.now();
  function tick() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    raf = requestAnimationFrame(tick);
    const now = (performance.now() - t0) / 1000;
    mx += (tmx - mx) * 0.06;
    my += (tmy - my) * 0.06;
    // Scatter starts once the desk's middle rises past the middle of the
    // screen, so it works the same on a phone, where the desk sits below the
    // text, as on a desktop, where it starts there.
    const vh = window.innerHeight;
    const h = hero!.offsetHeight || vh;
    const r = root!.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (vh * 0.5 - (r.top + r.height * 0.5)) / (vh * 0.7)));
    const ease = p * p * (3 - 2 * p); // smoothstep: slow start, decisive middle
    const travel = Math.max(window.innerWidth, h) * 0.75;
    for (const t of toys) {
      t.lift += ((t === active ? 1 : 0) - t.lift) * 0.15;
      const float = Math.sin(now * 0.9 + t.phase) * 7 * (1 - ease);
      const x = t.ax * ease * travel * t.depth + mx * 16 * t.depth;
      const y = t.ay * ease * travel * t.depth + my * 12 * t.depth + float - t.lift * 10;
      const rot = t.spin * ease * 2.4 + Math.sin(now * 0.6 + t.phase) * 2 * (1 - ease) - t.lift * 3 * Math.sign(t.spin || 1);
      const s = 1 + ease * 0.35 * t.depth + t.lift * 0.08;
      t.el.style.opacity = String(1 - Math.min(1, Math.max(0, (p - 0.3) / 0.4)));
      t.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    }
  }
  tick();
}
