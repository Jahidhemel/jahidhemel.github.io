// Beyond-work photos as a fanned hand of cards. The front card sits in the
// middle; the rest spread out to each side, lower and turned. The deck moves
// on its own while it is on screen, and a click, arrow key or swipe moves it
// by hand. The new front photo arrives through a grid of dark pixels that
// clear in random order.

export function mountFan({ reduced }: { reduced: boolean }) {
  const stage = document.getElementById('fanStage');
  if (!stage) return;
  const cards = Array.from(stage.querySelectorAll<HTMLElement>('.fan__card'));
  const n = cards.length;
  const num = document.getElementById('fanNum');
  const cap = document.getElementById('fanCap');
  let cur = 0;

  // Pixel veil: one per card, built once.
  const COLS = 9, ROWS = 12;
  if (!reduced) {
    cards.forEach((c) => {
      const v = document.createElement('div');
      v.className = 'fan__veil';
      v.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < COLS * ROWS; i++) v.appendChild(document.createElement('i'));
      c.appendChild(v);
    });
  }

  cards.slice(0, 4).concat(cards.slice(-3)).forEach((c) => c.querySelector('img')?.setAttribute('loading', 'eager'));

  function layout() {
    const narrow = window.innerWidth < 700;
    const reach = narrow ? 2 : 3;
    cards.forEach((c, i) => {
      // Signed distance from the front card, wrapped round the deck.
      let k = i - cur;
      if (k > n / 2) k -= n;
      if (k < -n / 2) k += n;
      const a = Math.abs(k);
      const hidden = a > reach;
      c.style.setProperty('--k', String(k));
      c.style.setProperty('--a', String(Math.min(a, reach + 1)));
      c.style.zIndex = String(20 - a);
      c.classList.toggle('is-front', k === 0);
      c.classList.toggle('is-hidden', hidden);
      c.tabIndex = hidden ? -1 : 0;
      c.setAttribute('role', 'button');
      c.setAttribute('aria-label', k === 0 ? `${c.dataset.cap}. Open the photo` : `Show ${c.dataset.cap}`);
    });
    if (num) num.textContent = String(cur + 1).padStart(2, '0');
    if (cap) cap.textContent = cards[cur].dataset.cap ?? '';
  }

  function pixelIn(c: HTMLElement) {
    const v = c.querySelector<HTMLElement>('.fan__veil');
    if (!v) return;
    const cells = Array.from(v.children) as HTMLElement[];
    v.classList.remove('is-clear');
    cells.forEach((cell) => { cell.style.transitionDelay = `${Math.random() * 420}ms`; });
    void v.offsetWidth; // restart the transition
    v.classList.add('is-on');
    requestAnimationFrame(() => requestAnimationFrame(() => v.classList.add('is-clear')));
  }

  // Ambient: a blurred copy of the front photo fills the section behind the
  // deck, cross-fading between two layers, and the page wash takes the
  // photo's own colour while this section is on screen.
  const amb = document.getElementById('fanAmbient');
  const layers = amb ? (Array.from(amb.children) as HTMLElement[]) : [];
  const section = stage.closest('section');
  let flip = 0, inSection = false;
  const tones: (string | null)[] = cards.map(() => null);
  function tone(i: number): string | null {
    if (tones[i]) return tones[i];
    const img = cards[i].querySelector('img');
    if (!img || !img.complete || !img.naturalWidth) return null;
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 12;
      const cx = cv.getContext('2d')!; cx.drawImage(img, 0, 0, 12, 12);
      const d = cx.getImageData(0, 0, 12, 12).data;
      // Weight vivid pixels more, so a sunset reads orange and not brown.
      let r = 0, g = 0, b = 0, w = 0;
      for (let k = 0; k < d.length; k += 4) {
        const mx = Math.max(d[k], d[k + 1], d[k + 2]), mn = Math.min(d[k], d[k + 1], d[k + 2]);
        const wt = 0.15 + (mx - mn) / 255;
        r += d[k] * wt; g += d[k + 1] * wt; b += d[k + 2] * wt; w += wt;
      }
      r /= w; g /= w; b /= w;
      // Lift it so the wash glows rather than greys out.
      const m = Math.max(r, g, b) || 1, f = Math.min(2.2, 235 / m);
      tones[i] = `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
    } catch { tones[i] = null; }
    return tones[i];
  }
  function ambient() {
    const img = cards[cur].querySelector('img');
    if (layers.length === 2 && img) {
      flip ^= 1;
      layers[flip].style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      layers[flip].classList.add('is-on');
      layers[flip ^ 1].classList.remove('is-on');
    }
    if (inSection) {
      const t = tone(cur);
      if (t) document.documentElement.style.setProperty('--pw', t);
    }
  }
  if (section) {
    new IntersectionObserver(([e]) => {
      inSection = e.intersectionRatio > 0.3;
      if (inSection) window.setTimeout(ambient, 60); // after the section's own wash is applied
    }, { threshold: [0, 0.3, 0.6] }).observe(section);
  }
  // Images are lazy; once they arrive, the deck can read their colours.
  cards.forEach((c) => c.querySelector('img')?.addEventListener('load', () => { if (c.classList.contains('is-front')) ambient(); }));

  function go(to: number) {
    const next = ((to % n) + n) % n;
    if (next === cur) return;
    cur = next;
    layout();
    ambient();
    if (!reduced) pixelIn(cards[cur]);
  }

  cards.forEach((c, i) => {
    c.addEventListener('click', () => {
      if (moved) return;
      if (i === cur) document.dispatchEvent(new CustomEvent('lb:open', { detail: i }));
      else go(i);
      pause();
    });
    c.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); }
    });
  });
  document.getElementById('fanPrev')?.addEventListener('click', () => { go(cur - 1); pause(); });
  document.getElementById('fanNext')?.addEventListener('click', () => { go(cur + 1); pause(); });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { go(cur + 1); pause(); }
    if (e.key === 'ArrowLeft') { go(cur - 1); pause(); }
  });

  // Swipe or drag sideways to move one card.
  let x0 = 0, moved = false, down = false;
  stage.addEventListener('pointerdown', (e) => { down = true; moved = false; x0 = e.clientX; });
  stage.addEventListener('pointermove', (e) => {
    if (!down || moved) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 40) { moved = true; go(cur + (dx < 0 ? 1 : -1)); pause(); }
  });
  window.addEventListener('pointerup', () => { down = false; window.setTimeout(() => { moved = false; }, 0); });

  // Autoplay while visible; a hand on the deck pauses it for a while.
  let timer = 0, visible = false, holdUntil = 0;
  function pause() { holdUntil = performance.now() + 7000; }
  function loop() {
    window.clearTimeout(timer);
    if (!visible || reduced) return;
    timer = window.setTimeout(() => {
      if (performance.now() > holdUntil && !stage!.matches(':hover')) go(cur + 1);
      loop();
    }, 3200);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; loop(); }, { threshold: 0.35 }).observe(stage);

  let rz = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(layout); });
  layout();
  ambient();
}
