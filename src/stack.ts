/**
 * Work: the projects as a pinned stack of coloured cards.
 *
 * The section pins for one screen per card. Each new card flies in from the
 * side, tilted, and settles on top; the cards under it step up and back so
 * their top edges peek out, and dim a little. Everything is scrubbed by the
 * scroll position, so scrolling back up sends each card out the way it came.
 *
 * Phones, short screens and reduced motion keep the plain list the markup
 * already is.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const REST = [-1.2, 1.4, -0.9, 1.1, -0.6]; // resting tilt per card, in degrees

export function mountStack({ reduced }: { reduced: boolean }) {
  const stack = document.getElementById('workStack');
  const pin = stack?.querySelector<HTMLElement>('.stack__pin');
  if (!stack || !pin || reduced) return;
  const num = document.getElementById('stackNum');
  const wide = window.matchMedia('(min-width: 901px) and (min-height: 620px)');
  let ctx: gsap.Context | null = null;

  const build = () => {
    ctx?.revert();
    ctx = null;
    stack.classList.remove('is-stacked');
    if (wide.matches) {
      stack.classList.add('is-stacked');
      ctx = gsap.context(() => {
        const cards = gsap.utils.toArray<HTMLElement>('.wcard', stack);
        gsap.set(cards, {
          xPercent: -50, yPercent: -50, transformOrigin: '50% 0%',
          rotation: (i: number) => REST[i % REST.length],
          zIndex: (i: number) => i + 1,
        });
        const tl = gsap.timeline({
          defaults: { ease: 'power2.out', duration: 1 },
          scrollTrigger: {
            trigger: stack,
            start: 'top top',
            end: () => `+=${(cards.length - 1) * window.innerHeight * 0.9}`,
            pin,
            scrub: 0.6,
            anticipatePin: 1,
            // created after the section trackers, but it changes where they
            // sit, so it has to measure first
            refreshPriority: 1,
            invalidateOnRefresh: true,
            onUpdate: (st) => {
              if (!num) return;
              const n = Math.min(cards.length, Math.round(st.progress * (cards.length - 1)) + 1);
              num.textContent = String(n).padStart(2, '0');
            },
          },
        });
        for (let i = 1; i < cards.length; i++) {
          const side = i % 2 ? -1 : 1; // alternate: left, right, left...
          tl.fromTo(
            cards[i],
            { x: () => side * window.innerWidth * 1.05, y: () => window.innerHeight * 0.14, rotation: side * 14 },
            { x: 0, y: 0, rotation: REST[i % REST.length] },
            i - 1,
          );
          for (let j = 0; j < i; j++) {
            const depth = i - j;
            tl.to(cards[j], { y: -depth * 16, scale: 1 - depth * 0.04, '--dim': Math.min(0.55, depth * 0.2) }, i - 1);
          }
        }
      }, stack);
    }
    ScrollTrigger.refresh();
  };

  build();
  wide.addEventListener('change', build);
}
