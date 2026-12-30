import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/* ---------------- Skills: the spec sheet draws itself ---------------- */
export function mountSpecs({ reduced }: { reduced: boolean }) {
  const grid = document.getElementById('specs');
  if (!grid) return;
  const cells = Array.from(grid.querySelectorAll<HTMLElement>('.spec'));
  cells.forEach((c) => {
    const f = document.createElement('span');
    f.className = 'spec__fill';
    f.setAttribute('aria-hidden', 'true');
    c.prepend(f);
  });

  // Hover scrambles the small label into a second word and back.
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ/·#';
  cells.forEach((c) => {
    const em = c.querySelector<HTMLElement>('.skill__n em');
    if (!em) return;
    const a = em.textContent ?? '', b = em.dataset.alt ?? a;
    let raf = 0;
    const run = (to: string) => {
      cancelAnimationFrame(raf);
      if (reduced) { em.textContent = to; return; }
      const from = em.textContent ?? '';
      const len = Math.max(from.length, to.length);
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / 420);
        let out = '';
        for (let i = 0; i < len; i++) {
          if (i / len < p) out += to[i] ?? '';
          else out += to[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        em.textContent = out;
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    c.addEventListener('pointerenter', () => run(b));
    c.addEventListener('pointerleave', () => run(a));
  });

  if (reduced) return;
  // Lines draw in, then the cells rise into place.
  gsap.set(cells, { '--lx': 0, '--ly': 0 });
  const inner = cells.map((c) => Array.from(c.children).filter((k) => !k.classList.contains('spec__fill')));
  gsap.set(inner.flat(), { autoAlpha: 0, y: 24 });
  const tl = gsap.timeline({ scrollTrigger: { trigger: grid, start: 'top 80%', once: true } });
  tl.to(cells, { '--lx': 1, duration: 0.9, ease: 'power3.inOut', stagger: 0.08 })
    .to(cells, { '--ly': 1, duration: 0.9, ease: 'power3.inOut', stagger: 0.08 }, 0.1)
    .to(inner.flat(), { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.035 }, 0.35);
}

/* ---------------- AI: the section pins and the desk acts out each step ---------------- */
export function mountDesk({ reduced }: { reduced: boolean }) {
  const ai = document.querySelector<HTMLElement>('.ai');
  const desk = document.getElementById('desk');
  if (!ai || !desk) return;
  const steps = Array.from(ai.querySelectorAll<HTMLElement>('.step'));
  const scenes = Array.from(desk.querySelectorAll<HTMLElement>('.scene'));
  const dots = Array.from(desk.querySelectorAll<HTMLElement>('.desk__dots li'));
  let cur = -1;
  let play: gsap.core.Timeline | null = null;

  function scene(i: number): gsap.core.Timeline {
    const s = scenes[i];
    const tl = gsap.timeline();
    if (i === 0) {
      const lines = s.querySelectorAll('.l');
      tl.from(s.querySelector('.scene__prompt'), { autoAlpha: 0, x: -10, duration: 0.4 })
        .from(lines, { autoAlpha: 0, x: -14, duration: 0.35, stagger: 0.22, ease: 'power2.out' }, '+=0.15')
        .from(s.querySelector('.scene__ok'), { autoAlpha: 0, y: 8, duration: 0.4 }, '+=0.2');
    } else if (i === 1) {
      const strike = s.querySelector('s'), ins = s.querySelector('ins');
      tl.from(s.querySelector('.bubble--in'), { autoAlpha: 0, y: 14, duration: 0.45 })
        .from(s.querySelector('.bubble--ai'), { autoAlpha: 0, y: 14, duration: 0.45 }, '+=0.35')
        .fromTo(strike, { textDecorationColor: 'transparent' }, { textDecorationColor: '#FF7A93', duration: 0.3 }, '+=0.5')
        .from(ins, { autoAlpha: 0, duration: 0.5 }, '+=0.1')
        .from(s.querySelector('.scene__ok'), { autoAlpha: 0, y: 8, duration: 0.4 }, '+=0.25');
    } else {
      const rows = Array.from(s.querySelectorAll<HTMLElement>('li'));
      rows.forEach((r) => r.classList.remove('is-done'));
      tl.from(rows, { autoAlpha: 0, x: 16, duration: 0.35, stagger: 0.1 });
      rows.forEach((r, k) => tl.call(() => r.classList.add('is-done'), [], 0.6 + k * 0.45));
      const ok = s.querySelector('.scene__ok');
      if (ok) tl.from(ok, { autoAlpha: 0, y: 8, duration: 0.4 }, '+=0.2');
    }
    return tl;
  }

  function show(i: number) {
    if (i === cur) return;
    cur = i;
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
    scenes.forEach((s, k) => s.classList.toggle('is-on', k === i));
    play?.progress(1).kill();
    if (reduced) {
      scenes[i].querySelectorAll('li').forEach((li) => li.classList.add('is-done'));
      return;
    }
    play = scene(i);
  }
  show(0);
  if (reduced) return;

  const mm = gsap.matchMedia();
  // Wide and tall enough: pin the section and step through by scroll.
  mm.add('(min-width: 1000px) and (min-height: 700px)', () => {
    ai.classList.add('is-pinned');
    const st = ScrollTrigger.create({
      trigger: ai, start: 'top 110px', end: () => `+=${window.innerHeight * 2.2}`,
      pin: true, anticipatePin: 1, refreshPriority: 1,
      onUpdate: (self) => show(Math.min(3, Math.floor(self.progress * 4))),
    });
    ScrollTrigger.refresh();
    return () => { st.kill(); ai.classList.remove('is-pinned'); };
  });
  // Smaller screens: no pin; the desk plays the steps in turn while visible.
  mm.add('(max-width: 999px), (max-height: 699px)', () => {
    let t = 0;
    const st = ScrollTrigger.create({
      trigger: desk, start: 'top 85%', end: 'bottom 15%',
      onToggle: (self) => {
        window.clearInterval(t);
        if (self.isActive) t = window.setInterval(() => show((cur + 1) % 4), 4200);
      },
    });
    // A step tapped or scrolled past also takes the desk there.
    steps.forEach((s, k) => s.addEventListener('click', () => show(k)));
    return () => { st.kill(); window.clearInterval(t); };
  });
}

/* ---------------- Stories: each case slides over the last ---------------- */
export function mountStoryStack({ reduced }: { reduced: boolean }) {
  const stack = document.getElementById('storyStack');
  if (!stack) return;
  const cards = Array.from(stack.querySelectorAll<HTMLElement>(':scope > .story'));
  cards.forEach((c, i) => c.style.setProperty('--si', String(i)));
  if (reduced) return;
  cards.slice(0, -1).forEach((card, i) => {
    const next = cards[i + 1];
    gsap.fromTo(card, { scale: 1, filter: 'brightness(1)' }, {
      scale: 0.93, filter: 'brightness(0.55)', ease: 'none',
      scrollTrigger: {
        trigger: next, start: 'top bottom', end: () => `top ${96 + (i + 1) * 16}px`, scrub: true,
        // An open story is being read: leave it at full size.
        onUpdate: () => { if (card.querySelector('.story__full[open]')) gsap.set(card, { scale: 1, filter: 'none' }); },
      },
    });
  });
  // Opening or closing a story changes the page height.
  stack.querySelectorAll('.story__full').forEach((d) => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
}
