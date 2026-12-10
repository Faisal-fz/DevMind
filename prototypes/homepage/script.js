(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Navbar ----------

  const nav = document.getElementById("nav");
  const updateNav = () => nav.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", updateNav, { passive: true });
  updateNav();

  // ---------- Fade in on scroll ----------

  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));

  // Stagger for the AI tags, read by the CSS transition delay
  document.querySelectorAll(".editor-tags li").forEach((tag, index) => {
    tag.style.setProperty("--i", String(index));
  });

  // ---------- Pricing toggle ----------

  const PRO_PRICES = {
    monthly: { price: "$8", unit: "/month", note: "Billed monthly" },
    yearly: { price: "$72", unit: "/year", note: "Works out to $6 a month" },
  };
  const periodButtons = document.querySelectorAll("[data-period]");

  function showPeriod(period) {
    const { price, unit, note } = PRO_PRICES[period];
    document.getElementById("pro-price").textContent = price;
    document.getElementById("pro-unit").textContent = unit;
    document.getElementById("pro-note").textContent = note;
    periodButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.period === period));
    });
  }
  periodButtons.forEach((button) => {
    button.addEventListener("click", () => showPeriod(button.dataset.period));
  });

  document.getElementById("year").textContent = String(new Date().getFullYear());

  // ---------- Chaos icons ----------

  const MIN_SPEED = 25; // px per second
  const MAX_SPEED = 60;
  const FLEE_SPEED = 340;
  const WANDER = 1.2; // how quickly icons change direction, radians per second
  const REPEL_RADIUS = 120; // px from the cursor
  const REPEL_FORCE = 2200; // px per second squared, right at the cursor

  const box = document.getElementById("chaos");
  const pointer = { x: 0, y: 0, inside: false };
  let bounds = { width: 0, height: 0 };
  let frame = 0;
  let lastTime = 0;

  const random = (min, max) => min + Math.random() * (max - min);

  const icons = [...box.querySelectorAll(".chaos-icon")].map((element) => {
    const angle = random(0, Math.PI * 2);
    const speed = random(MIN_SPEED, MAX_SPEED);
    return {
      element,
      size: element.offsetWidth,
      x: 0,
      y: 0,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      phase: random(0, Math.PI * 2),
    };
  });

  function measure() {
    bounds = { width: box.clientWidth, height: box.clientHeight };
  }

  // Start in a jittered 2-column grid so icons don't pile up
  function scatter() {
    const columns = 2;
    const rows = Math.ceil(icons.length / columns);
    icons.forEach((icon, index) => {
      const cellWidth = bounds.width / columns;
      const cellHeight = bounds.height / rows;
      icon.x = cellWidth * (index % columns) + random(0, Math.max(0, cellWidth - icon.size));
      icon.y = cellHeight * Math.floor(index / columns) + random(0, Math.max(0, cellHeight - icon.size));
    });
  }

  function steer(icon, dt) {
    // Wander: turn the velocity by a small random angle
    const turn = random(-WANDER, WANDER) * dt * 4;
    const { vx, vy } = icon;
    icon.vx = vx * Math.cos(turn) - vy * Math.sin(turn);
    icon.vy = vx * Math.sin(turn) + vy * Math.cos(turn);

    if (pointer.inside) {
      const dx = icon.x + icon.size / 2 - pointer.x;
      const dy = icon.y + icon.size / 2 - pointer.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < REPEL_RADIUS) {
        const push = REPEL_FORCE * (1 - distance / REPEL_RADIUS) * dt;
        icon.vx += (dx / distance) * push;
        icon.vy += (dy / distance) * push;
      }
    }

    // Ease back to drifting speed after being pushed
    const speed = Math.hypot(icon.vx, icon.vy) || 1;
    let target = speed;
    if (speed > MAX_SPEED) target = Math.min(FLEE_SPEED, MAX_SPEED + (speed - MAX_SPEED) * Math.exp(-2.5 * dt));
    if (speed < MIN_SPEED) target = MIN_SPEED;
    icon.vx *= target / speed;
    icon.vy *= target / speed;
  }

  function move(icon, dt) {
    const maxX = Math.max(0, bounds.width - icon.size);
    const maxY = Math.max(0, bounds.height - icon.size);
    icon.x += icon.vx * dt;
    icon.y += icon.vy * dt;

    if (icon.x < 0 || icon.x > maxX) {
      icon.vx = Math.abs(icon.vx) * (icon.x < 0 ? 1 : -1);
      icon.x = Math.min(Math.max(icon.x, 0), maxX);
    }
    if (icon.y < 0 || icon.y > maxY) {
      icon.vy = Math.abs(icon.vy) * (icon.y < 0 ? 1 : -1);
      icon.y = Math.min(Math.max(icon.y, 0), maxY);
    }
  }

  function draw(icon, time) {
    const rotation = Math.sin(time * 0.9 + icon.phase) * 12;
    const scale = 1 + Math.sin(time * 1.7 + icon.phase) * 0.06;
    icon.element.style.transform =
      `translate(${icon.x}px, ${icon.y}px) rotate(${rotation}deg) scale(${scale})`;
  }

  function tick(now) {
    // Capped so icons don't jump after the tab was in the background
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    for (const icon of icons) {
      steer(icon, dt);
      move(icon, dt);
      draw(icon, now / 1000);
    }
    frame = requestAnimationFrame(tick);
  }

  function start() {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function trackPointer(event) {
    // Dragging a finger is scrolling, not hovering
    if (event.pointerType === "touch") return;
    const rect = box.getBoundingClientRect();
    pointer.x = event.clientX - rect.left - box.clientLeft;
    pointer.y = event.clientY - rect.top - box.clientTop;
    pointer.inside = true;
  }

  measure();
  scatter();
  icons.forEach((icon) => draw(icon, 0));

  new ResizeObserver(() => {
    measure();
    icons.forEach((icon) => {
      move(icon, 0);
      if (!frame) draw(icon, 0);
    });
  }).observe(box);

  if (!reducedMotion) {
    box.addEventListener("pointermove", trackPointer);
    box.addEventListener("pointerleave", () => { pointer.inside = false; });
    // Only animate while the box is on screen
    new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(box);
  }
})();
