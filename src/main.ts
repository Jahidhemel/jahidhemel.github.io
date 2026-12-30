import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { mountCodeBg } from './codebg';
import { mountGuide } from './guide';
import { mountStory2 } from './story2';
import { runIntro, shouldRunIntro, revealHeroInstantly } from './intro';
import { mountRecs } from './recs';
import { canTilt, mountTilt } from './tilt';
import { mountSparkle } from './sparkle';
import './story2.css';
import { mountTicketField } from './ticketfield';
import { mountToys } from './toys';
import { mountStack } from './stack';
import { mountLightbox } from './lightbox';
import { mountPile } from './pile';
import { mountFan } from './fan';
import './motion.css';

gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll<T>(s));

/* ---------------- smooth scroll ---------------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function scrollTo(target: string) {
  const el = document.querySelector(target);
  if (!el) return;
  if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -20, duration: 1.2 });
  else el.scrollIntoView({ behavior: 'smooth' });
}
$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const href = a.getAttribute('href')!;
    if (href.length < 2) return;
    e.preventDefault();
    scrollTo(href);
    history.replaceState(null, '', href);
    navLinks?.classList.remove('is-open');
    burger?.setAttribute('aria-expanded', 'false');
  });
});

/* ---------------- nav ---------------- */
const nav = $('#nav');
const navLinks = $('#navLinks');
const burger = $('#navBurger');
burger?.addEventListener('click', () => {
  const open = navLinks!.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', String(open));
});
ScrollTrigger.create({ start: 40, onUpdate: (st) => nav?.classList.toggle('is-scrolled', st.scroll() > 40) });

/* ---------------- guide + section tracking ---------------- */
const intro = shouldRunIntro(reduced);
const guide = mountGuide($('#guideRoot')!, { reduced, intro });
// Each section's colour for the page wash, and which side its glow sits on.
// The hero has its own hover wash, so the page wash stays off there.
const SECTION_WASH: Record<string, [string, string]> = {
  about: ['#FF7A93', '25%'],
  skills: ['#5AA9FF', '75%'],
  ai: ['#9B7BFF', '30%'],
  experience: ['#FFB84D', '70%'],
  stories: ['#45E0A0', '30%'],
  education: ['#5AA9FF', '70%'],
  recommendations: ['#FF9A5A', '30%'],
  work: ['#9B7BFF', '50%'],
  life: ['#45E0A0', '70%'],
  contact: ['#FFB84D', '50%'],
};
$$('[data-section]').forEach((sec) => {
  const id = sec.dataset.section!;
  ScrollTrigger.create({
    trigger: sec,
    start: 'top 55%',
    end: 'bottom 55%',
    onEnter: () => activate(id),
    onEnterBack: () => activate(id),
  });
});
function activate(id: string) {
  const wash = SECTION_WASH[id];
  const root = document.documentElement;
  root.classList.toggle('has-pagewash', !!wash);
  if (wash) {
    root.style.setProperty('--pw', wash[0]);
    root.style.setProperty('--pwx', wash[1]);
  }
  guide.setSection(id);
  $$('[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === id));
}
if (lenis) lenis.on('scroll', ({ velocity }) => guide.setVelocity(velocity));

/* ---------------- intro gate ---------------- */
// Things that type/count in the hero wait until Ping has delivered the hero
// (or immediately when the intro doesn't run).
const heroReadyQueue: Array<() => void> = [];
let heroReady = false;
function onHeroReady(fn: () => void) { heroReady ? fn() : heroReadyQueue.push(fn); }
function markHeroReady() {
  if (heroReady) return;
  heroReady = true;
  document.documentElement.classList.remove('intro');
  heroReadyQueue.splice(0).forEach((fn) => fn());
}
const deliverables = $$('[data-deliver]');
if (intro) {
  window.addEventListener('load', () => runIntro(guide, deliverables, markHeroReady), { once: true });
} else {
  revealHeroInstantly(deliverables);
  markHeroReady();
}

/* ---------------- hero: split name ---------------- */
const splits = $$('.hero__line .split');
if (reduced || intro) gsap.set(splits, { y: 0 });
else {
  gsap.set(splits, { yPercent: 110 });
  gsap.to(splits, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: 0.12, delay: 0.15 });
}

/* ---------------- typewriter ---------------- */
const phrases = [
  'I help Shopify merchants get what they came for.',
  'I reproduce the problem before I touch anything.',
  'I run the support and QA teams at Efoli.',
  'I would rather fix it than explain why it broke.',
];
const tw = $('#typewriter');
if (tw) {
  if (reduced) tw.textContent = phrases[0];
  else {
    let p = 0, i = 0, del = false;
    const tick = () => {
      const text = phrases[p];
      tw.textContent = text.slice(0, i);
      let wait = del ? 28 : 46;
      if (!del && i === text.length) { wait = 2200; del = true; }
      else if (del && i === 0) { del = false; p = (p + 1) % phrases.length; wait = 350; }
      else i += del ? -1 : 1;
      setTimeout(tick, wait);
    };
    onHeroReady(() => setTimeout(tick, 400));
  }
}

/* ---------------- hero: the desk of toys ---------------- */
mountToys({ reduced });

/* ---------------- reserve the space the typing needs ---------------- */
// The tagline types itself out, so its height changes as it goes: it wraps onto
// a second line and pushes the rest of the page down while somebody is reading
// it. Measure the tallest state it can reach and hold that much room from the start.
function lockTypingHeights() {
  if (tw) {
    const holder = tw.closest<HTMLElement>('.hero__tag');
    if (holder) {
      const keep = tw.textContent;
      holder.style.minHeight = '';
      let tallest = 0;
      for (const phrase of phrases) {
        tw.textContent = phrase;
        tallest = Math.max(tallest, holder.offsetHeight);
      }
      tw.textContent = keep;
      holder.style.minHeight = `${tallest}px`;
    }
  }
}
lockTypingHeights();
// Fonts land after first paint and change how the text wraps, so measure again.
if (document.fonts?.ready) document.fonts.ready.then(lockTypingHeights);
let relock = 0;
window.addEventListener('resize', () => {
  clearTimeout(relock);
  relock = window.setTimeout(lockTypingHeights, 200);
}, { passive: true });

/* ---------------- reveals ---------------- */
if (!reduced) {
  // clearProps on arrival, not just y:0. GSAP leaves an identity transform
  // behind, and an ancestor with any transform becomes the containing block
  // for position:fixed. That is what stopped the pinned diagram in story two
  // from pinning: it was being placed against its own card, off screen.
  $$('[data-reveal]').forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 0.9, ease: 'power3.out',
      onComplete: () => gsap.set(el, { clearProps: 'transform' }),
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  $$('[data-stagger]').forEach((grp) => {
    const kids = Array.from(grp.children);
    gsap.to(kids, {
      opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08,
      onComplete: () => gsap.set(kids, { clearProps: 'transform' }),
      scrollTrigger: { trigger: grp, start: 'top 85%', once: true },
    });
  });
  // app cards: give each its place in line, then let the CSS stagger them in
  const apps = $('.apps');
  if (apps) {
    $$('.app', apps).forEach((a, i) => a.style.setProperty('--i', String(i)));
    ScrollTrigger.create({ trigger: apps, start: 'top 88%', once: true, onEnter: () => apps.classList.add('is-in') });
  }
  // gentle parallax on the about photo + contact card
  const media = $('.about__media');
  if (media) gsap.to(media, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: '#about', start: 'top bottom', end: 'bottom top', scrub: true } });
} else {
  gsap.set(['[data-reveal]', '[data-stagger] > *'], { opacity: 1, y: 0 });
  $('.apps')?.classList.add('is-in');
}

/* ---------------- work: the card stack ---------------- */
mountStack({ reduced });
mountPile({ reduced });
mountFan({ reduced });

/* story results count up the first time they are seen */
$$<HTMLElement>('[data-countup]').forEach((el) => {
  const to = Number(el.dataset.countup), pre = el.dataset.prefix ?? '';
  if (reduced || !to) return;
  const o = { v: 0 };
  el.textContent = pre + '0';
  gsap.to(o, {
    v: to, duration: 1.6, ease: 'power3.out',
    onUpdate: () => { el.textContent = pre + Math.round(o.v); },
    scrollTrigger: { trigger: el, start: 'top 85%', once: true },
  });
});

/* ---------------- counters ---------------- */
$$('.count').forEach((el) => {
  const to = Number(el.dataset.count || 0);
  if (reduced) { el.textContent = String(to); return; }
  const o = { v: 0 };
  onHeroReady(() => gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', delay: 0.3, onUpdate: () => (el.textContent = String(Math.round(o.v))) }));
});

/* ---------------- cards: cursor spotlight ---------------- */
$$('.card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

/* ---------------- magnetic buttons ---------------- */
if (!reduced && window.matchMedia('(pointer: fine)').matches) {
  $$('.magnetic').forEach((btn) => {
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ---------------- about: ticket journey ---------------- */
const journey = $('#journey');
if (journey) {
  const stages = $$('.journey__stage', journey);
  const bar = $('#journeyBar')!;
  const card = $('#journeyCard')!;
  const text = $('#journeyText')!;
  const who = $('b', card)!;
  const msgs = ['"My discount is not applying"', 'Which plan, which theme, guest or logged in?', 'Got it on a test store. Guest checkout.', 'Fixed, written up, followed up. ✓'];
  const whos = ['Merchant', 'Hemel', 'Hemel', 'Hemel'];
  const run = () => {
    stages.forEach((s) => s.classList.remove('is-done'));
    card.classList.remove('is-resolved');
    gsap.set(bar, { width: 0 });
    gsap.set(card, { left: '12.5%' });
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.2 });
    stages.forEach((s, i) => {
      tl.call(() => { s.classList.add('is-done'); text.textContent = msgs[i]; who.textContent = whos[i]; if (i === 3) card.classList.add('is-resolved'); })
        .to(card, { left: `${12.5 + i * 25}%`, duration: 0.9, ease: 'power2.inOut' }, '<')
        .to(bar, { width: `${(i / 3) * 100}%`, duration: 0.9, ease: 'power2.inOut' }, '<')
        .to({}, { duration: 1.1 });
    });
    tl.call(() => { stages.forEach((s) => s.classList.remove('is-done')); card.classList.remove('is-resolved'); });
    return tl;
  };
  if (reduced) {
    stages.forEach((s) => s.classList.add('is-done'));
    gsap.set(bar, { width: '100%' }); gsap.set(card, { left: '87.5%' }); text.textContent = msgs[3]; who.textContent = whos[3]; card.classList.add('is-resolved');
  } else {
    let tl: gsap.core.Timeline | null = null;
    ScrollTrigger.create({ trigger: journey, start: 'top 85%', end: 'bottom 10%', onEnter: () => (tl ??= run()), onLeave: () => tl?.pause(), onEnterBack: () => tl?.play(), onLeaveBack: () => tl?.pause() });
  }
}

/* ---------------- AI: dashboard ---------------- */
const dash = $('#dash');
if (dash) {
  const bars = $('#dashBars')!;
  const feed = $$('#dashFeed li');
  if (reduced) { bars.classList.add('is-on'); }
  else {
    ScrollTrigger.create({
      trigger: dash, start: 'top 80%', once: true,
      onEnter: () => {
        bars.classList.add('is-on');
        gsap.to(feed, { opacity: 1, y: 0, duration: 0.5, stagger: 0.35, delay: 0.6, ease: 'power2.out' });
        // keep the feed alive: rotate items in and out
        gsap.delayedCall(4, () => {
          const cycle = () => {
            const first = feed[0];
            gsap.to(first, { opacity: 0, x: -10, duration: 0.3, onComplete: () => {
              feed.push(feed.shift()!); feed[feed.length - 1].parentElement!.append(first);
              gsap.fromTo(first, { opacity: 0, y: 8, x: 0 }, { opacity: 1, y: 0, duration: 0.4 });
              gsap.delayedCall(3.2, cycle);
            } });
          };
          cycle();
        });
      },
    });
  }
}

/* ---------------- code backgrounds ---------------- */
const heroCode = $<HTMLCanvasElement>('#heroCode');
const heroField = $<HTMLCanvasElement>('#heroField');
const aiCode = $<HTMLCanvasElement>('#aiCode');

// Which background the hero gets. The ticket field is the default on a
// pointer device; phones keep the lighter 2D code canvas untouched.
// ?fx=code forces the old one, ?fx=field forces the new one, for comparing.
const fx = new URLSearchParams(location.search).get('fx');
// Under reduced motion the stylesheet hides every .codebg, so there is no
// point building a GL context nobody will see.
const wantField = !reduced && (fx === 'field' || (fx !== 'code' && window.matchMedia('(min-width: 861px)').matches));

let fieldOn = false;
if (heroField && wantField) {
  fieldOn = !!mountTicketField(heroField, { count: 1600 });
}
if (heroField && !fieldOn) heroField.style.display = 'none';

// The code canvas stays as the fallback, and never runs underneath the field.
if (heroCode) {
  if (fieldOn) heroCode.style.display = 'none';
  else mountCodeBg(heroCode, { density: 10, reduced });
}
if (aiCode) mountCodeBg(aiCode, { density: 7, reduced });

/* ---------------- touch: duck while the page moves ---------------- */
// On a phone Ping sits on the bottom edge, which is exactly where a thumb
// scrolls, so it drops out of the way until the page is still again.
if (!reduced && window.matchMedia('(hover: none)').matches) {
  let idle = 0;
  window.addEventListener('scroll', () => {
    guide.setScrolling(true);
    clearTimeout(idle);
    idle = window.setTimeout(() => guide.setScrolling(false), 240);
  }, { passive: true });
}

/* ---------------- 3D tilt ---------------- */
// Pointer-only, so a phone gets the flat version and loses nothing.
if (canTilt()) {
  $$('.project').forEach((card) => {
    const wide = card.getBoundingClientRect().width > 680;
    mountTilt(card, { max: wide ? 3 : 7, perspective: wide ? 1600 : 900, lift: wide ? 4 : 6, sheen: true });
  });

  const frame = $('.about__frame');
  const media = $('.about__media');
  const badge = $('.about__badge');
  if (frame && media) {
    mountTilt(frame, {
      zone: media,
      max: 9,
      perspective: 800,
      lift: 0,
      scale: 1.02,
      sheen: true,
      layers: badge ? [{ el: badge, depth: 46 }] : [],
    });
  }

  // The travel photos get a stronger tilt: small tiles need more angle
  // before the depth reads at all.
  $$('.gallery figure').forEach((fig) => {
    mountTilt(fig, { max: 11, perspective: 620, lift: 4, scale: 1.03, sheen: true });
  });
}

/* ---------------- experience: the rail draws as you read ---------------- */
// One scrubbed tween on a single element, plus a class toggle per role.
const timeline = $('.timeline');
if (timeline && !reduced) {
  const rail = document.createElement('span');
  rail.className = 'timeline__progress';
  rail.setAttribute('aria-hidden', 'true');
  timeline.appendChild(rail);
  gsap.to(rail, {
    scaleY: 1,
    ease: 'none',
    scrollTrigger: { trigger: timeline, start: 'top 72%', end: 'bottom 78%', scrub: 0.4 },
  });
  $$('.tl').forEach((role) => {
    ScrollTrigger.create({
      trigger: role,
      start: 'top 74%',
      onEnter: () => role.classList.add('is-reached'),
      onLeaveBack: () => role.classList.remove('is-reached'),
    });
  });
} else if (timeline) {
  // Reduced motion still gets the finished state, not a dim grey track.
  const rail = document.createElement('span');
  rail.className = 'timeline__progress';
  rail.setAttribute('aria-hidden', 'true');
  rail.style.transform = 'scaleY(1)';
  timeline.appendChild(rail);
  $$('.tl').forEach((role) => role.classList.add('is-reached'));
}

/* ---------------- gallery: the photos drift inside their frames ---------------- */
// Driven through a custom property so the hover scale is left alone, and
// composited because only a transform changes.
if (!reduced) {
  $$('.gallery figure img').forEach((img) => {
    const tile = img.closest('li');
    if (!tile) return;
    gsap.fromTo(
      img,
      { '--py': '-3.2%' },
      {
        '--py': '3.2%',
        ease: 'none',
        scrollTrigger: { trigger: tile, start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
  });
}

/* ---------------- the photo viewer ---------------- */
mountLightbox(reduced);

/* ---------------- recommendations marquee ---------------- */
mountRecs(reduced);

/* ---------------- scroll progress ---------------- */
const progress = $('#progress');
if (progress) {
  const setP = (p: number) => progress.style.setProperty('--p', String(p));
  if (lenis) lenis.on('scroll', ({ progress: p }) => setP(p));
  else window.addEventListener('scroll', () => setP(window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight)), { passive: true });
}

/* ---------------- a sparkle trail behind the ring ---------------- */
mountSparkle();

/* ---------------- cursor ring ---------------- */
const cursor = $('#cursor');
if (cursor && !reduced && window.matchMedia('(pointer: fine)').matches) {
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.22, ease: 'power3.out' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.22, ease: 'power3.out' });
  document.documentElement.classList.add('has-cursor');
  window.addEventListener('pointermove', (e) => { cx(e.clientX); cy(e.clientY); cursor.classList.add('is-on'); }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
  document.addEventListener('pointerover', (e) => {
    const t = (e.target as Element).closest('a, button, [role="button"]');
    cursor.classList.toggle('is-link', !!t);
  });
}

/* ---------------- misc ---------------- */
$('#year')!.textContent = String(new Date().getFullYear());
window.addEventListener('load', () => ScrollTrigger.refresh());


/* ---------------- story two: the cart line that splits at checkout -------- */
// The diagram pins itself while you scroll past it, and a pin is measured the
// moment it is created. Built while its <details> was still closed it measured
// zero, so the pin never took and the whole thing scrolled past with the right
// half of the drawing still empty. It is built the first time the story is
// actually opened instead. mountStory2 guards against running twice.
const story2Details = document.querySelector<HTMLDetailsElement>('#story-2 details.story__full');

function buildStory2() {
  mountStory2();
  // One frame later, so the newly laid out diagram is what gets measured.
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

if (story2Details) {
  if (story2Details.open) buildStory2();
  story2Details.addEventListener('toggle', () => {
    if (story2Details.open) buildStory2();
    else ScrollTrigger.refresh();
  });
}

// Opening or closing any other disclosure changes the page height, so every
// trigger below it has to be recalculated.
document.querySelectorAll('details.story__full').forEach((d) => {
  if (d === story2Details) return;
  d.addEventListener('toggle', () => ScrollTrigger.refresh());
});
