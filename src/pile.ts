// Skills pile: the chips fall into a box when it scrolls into view and can be
// grabbed and thrown. matter-js does the physics; the chips stay real DOM
// text, positioned by transform each frame, so they remain readable and
// selectable by assistive tech. Loaded on demand so the first paint is not
// paying for a physics engine.

export function mountPile({ reduced }: { reduced: boolean }) {
  const box = document.getElementById('pile');
  if (!box) return;
  const chips = Array.from(box.querySelectorAll<HTMLElement>('.chip'));
  // Reduced motion: the chips simply sit in a wrapped row.
  if (reduced) { box.classList.add('is-static'); return; }

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import('matter-js').then((M) => start(M.default ?? M));
  }, { rootMargin: '0px 0px -25% 0px' });
  io.observe(box);

  function start(M: typeof import('matter-js')) {
    const { Engine, Bodies, Composite, Body, Mouse, MouseConstraint, Events } = M;
    box!.classList.add('is-live');
    const engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
    const fine = window.matchMedia('(pointer: fine)').matches;

    let W = box!.clientWidth, H = box!.clientHeight;
    const T = 200;
    const walls = [
      Bodies.rectangle(W / 2, H + T / 2, W * 3, T, { isStatic: true }),
      Bodies.rectangle(-T / 2, H / 2, T, H * 6, { isStatic: true }),
      Bodies.rectangle(W + T / 2, H / 2, T, H * 6, { isStatic: true }),
    ];
    Composite.add(engine.world, walls);

    // Chips drop in a loose shuffle from above the box, a few at a time.
    const order = chips.map((_, i) => i).sort(() => Math.random() - 0.5);
    const bodies: (Matter.Body | null)[] = chips.map(() => null);
    order.forEach((i, k) => {
      window.setTimeout(() => {
        const el = chips[i];
        const w = el.offsetWidth, h = el.offsetHeight;
        const b = Bodies.rectangle(
          w / 2 + Math.random() * Math.max(1, W - w), -h - Math.random() * 120, w, h,
          { chamfer: { radius: h / 2 }, restitution: 0.35, friction: 0.25, frictionAir: 0.012, density: 0.002 },
        );
        Body.setAngle(b, (Math.random() - 0.5) * 0.9);
        bodies[i] = b;
        Composite.add(engine.world, b);
        el.classList.add('is-in');
      }, k * 70);
    });

    // Dragging only with a mouse or trackpad. On touch screens the box must
    // not swallow the swipe that scrolls the page.
    if (fine) {
      const mouse = Mouse.create(box!);
      // matter attaches wheel listeners that block page scroll; take them off.
      const m = mouse as unknown as { mousewheel: EventListener; element: HTMLElement };
      m.element.removeEventListener('wheel', m.mousewheel);
      m.element.removeEventListener('mousewheel', m.mousewheel);
      m.element.removeEventListener('DOMMouseScroll', m.mousewheel);
      const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.2, render: { visible: false } } });
      Composite.add(engine.world, mc);
      Events.on(mc, 'startdrag', () => box!.classList.add('is-grabbing'));
      Events.on(mc, 'enddrag', () => box!.classList.remove('is-grabbing'));
    } else {
      const hint = document.getElementById('pileHint');
      if (hint) hint.textContent = 'Tap the box to shake it.';
      box!.addEventListener('click', () => {
        bodies.forEach((b) => b && Body.setVelocity(b, { x: (Math.random() - 0.5) * 14, y: -10 - Math.random() * 8 }));
      });
    }

    // Keep the walls where the box is if the window changes size.
    new ResizeObserver(() => {
      const nW = box!.clientWidth, nH = box!.clientHeight;
      if (nW === W && nH === H) return;
      W = nW; H = nH;
      Body.setPosition(walls[0], { x: W / 2, y: H + T / 2 });
      Body.setPosition(walls[2], { x: W + T / 2, y: H / 2 });
    }).observe(box!);

    // Run only while the box is on screen.
    let on = true, raf = 0, last = performance.now();
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }).observe(box!);

    function tick(now: number) {
      raf = 0;
      if (!on) return;
      Engine.update(engine, Math.min(32, now - last));
      last = now;
      for (let i = 0; i < chips.length; i++) {
        const b = bodies[i];
        if (!b) continue;
        // Anything thrown out of the box comes back in from the top.
        if (b.position.y > H + 300 || b.position.x < -300 || b.position.x > W + 300) {
          Body.setPosition(b, { x: W / 2, y: -40 }); Body.setVelocity(b, { x: 0, y: 0 });
        }
        const el = chips[i];
        el.style.transform = `translate(${b.position.x - el.offsetWidth / 2}px, ${b.position.y - el.offsetHeight / 2}px) rotate(${b.angle}rad)`;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
}
