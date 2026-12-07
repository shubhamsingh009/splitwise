/* Painted lilac meadow for the hero stage — florets and dried grass drawn from a
   seeded PRNG, three depth layers, pointer parallax, drifting pollen. */

(() => {
  const stage = document.getElementById("stage");
  if (!stage) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvases = [...stage.querySelectorAll("canvas.meadow")];

  const FLOWERS = ["#1c1540", "#34287a", "#5f4fb8", "#9a8cec", "#d6cfff", "#f8f6ff"];
  const HAZE = "#f2f1fb";
  const STRAW = ["#dccb9f", "#9c8657"];

  const LAYERS = [
    { base: 0.46, size: [0.7, 1.3], density: 1.5, haze: 0.62, straws: 0.04, wobble: 0.018, petals: false, mounds: [[0.22, 0.34, 0.05], [0.74, 0.3, 0.04]] },
    { base: 0.62, size: [0.85, 1.7], density: 2.1, haze: 0.32, straws: 0.06, wobble: 0.022, petals: false, mounds: [[0.44, 0.3, 0.06], [0.92, 0.24, 0.05]] },
    { base: 0.78, size: [1.1, 2.3], density: 2.5, haze: 0.08, straws: 0.09, wobble: 0.028, petals: true, mounds: [[0.1, 0.3, 0.07], [0.6, 0.36, 0.09]] },
  ];

  /* Seeded PRNG so every repaint looks the same. */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function toRgb(hex) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    const x = toRgb(a);
    const y = toRgb(b);
    const k = clamp(t, 0, 1);
    return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(
      x[1] + (y[1] - x[1]) * k
    )},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
  }

  function ridgeAt(layer, x) {
    let y = layer.base;
    for (const [cx, half, height] of layer.mounds) {
      const d = (x - cx) / half;
      if (Math.abs(d) < 1) y -= height * (1 - d * d);
    }
    y += Math.sin(x * 11 + layer.base * 30) * layer.wobble;
    y += Math.sin(x * 27.3 + layer.base * 13) * layer.wobble * 0.5;
    return y;
  }

  function paint(canvas, layer, seed) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth);
    const h = Math.round(canvas.clientHeight);
    if (!w || !h) return;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const rand = mulberry32(seed);
    const scale = clamp(w / 1100, 0.7, 1.35);
    const band = h * (1 - layer.base) + h * 0.1;
    const count = Math.min(2400, Math.round((w * band * layer.density) / 78));

    /* Dried straws first, so florets sit in front of them. */
    const strawCount = Math.round(count * layer.straws);
    ctx.lineCap = "round";
    for (let i = 0; i < strawCount; i += 1) {
      const x = rand() * w;
      const ridge = ridgeAt(layer, x / w) * h;
      const y = ridge + rand() * (h - ridge) * 0.85;
      const len = (6 + rand() * 26) * scale * (0.6 + (y / h) * 0.8);
      const lean = (rand() - 0.5) * len * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean, y - len);
      ctx.strokeStyle = mix(STRAW[0], HAZE, layer.haze * 0.5);
      ctx.globalAlpha = 0.18 + rand() * 0.3;
      ctx.lineWidth = Math.max(0.6, 1.05 * scale);
      ctx.stroke();

      if (rand() > 0.7) {
        ctx.beginPath();
        ctx.arc(x + lean, y - len, 1.3 * scale, 0, Math.PI * 2);
        ctx.fillStyle = STRAW[1];
        ctx.globalAlpha = 0.35;
        ctx.fill();
      }
    }

    /* Florets: denser and larger toward the foreground. */
    for (let i = 0; i < count; i += 1) {
      const x = rand() * w;
      const ridge = ridgeAt(layer, x / w) * h;
      const t = Math.pow(rand(), 0.72);
      const y = ridge + t * (h - ridge);
      if (y > h + 2) continue;

      const depth = clamp((y - ridge) / Math.max(1, h - ridge), 0, 1);
      const r = (layer.size[0] + rand() * (layer.size[1] - layer.size[0])) * scale * (0.55 + depth * 0.9);
      const color = FLOWERS[Math.min(FLOWERS.length - 1, 1 + Math.floor(rand() * (FLOWERS.length - 2)))];
      const shaded = mix(color, HAZE, layer.haze * (1 - depth) * 0.9 + rand() * 0.1);

      ctx.globalAlpha = 0.5 + depth * 0.45;

      if (layer.petals && r > 1.5) {
        const petals = 5;
        for (let p = 0; p < petals; p += 1) {
          const a = (p / petals) * Math.PI * 2 + rand() * 0.3;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.62, 0, Math.PI * 2);
          ctx.fillStyle = shaded;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = mix(color, "#ffffff", 0.55);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = shaded;
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    canvas.dataset.drawn = "true";
  }

  let frame = 0;
  function paintAll() {
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      canvases.forEach((canvas, i) => paint(canvas, LAYERS[i], 31 + i * 17));
    });
  }

  paintAll();

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(paintAll, 180);
  });

  /* Pollen ------------------------------------------------------- */
  const pollen = stage.querySelector(".pollen");
  if (pollen && !reduced) {
    for (let i = 0; i < 14; i += 1) {
      const dot = document.createElement("i");
      const size = 3 + Math.random() * 2.5;
      dot.style.left = `${4 + Math.random() * 92}%`;
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.animationDuration = `${9 + Math.random() * 10}s`;
      dot.style.animationDelay = `${-Math.random() * 12}s`;
      pollen.append(dot);
    }
  }

  /* Parallax ----------------------------------------------------- */
  if (!reduced) {
    stage.addEventListener("pointermove", (event) => {
      const rect = stage.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      stage.style.setProperty("--px", `${nx * 34}px`);
      stage.style.setProperty("--py", `${ny * 18}px`);
    });
    stage.addEventListener("pointerleave", () => {
      stage.style.setProperty("--px", "0px");
      stage.style.setProperty("--py", "0px");
    });
  }

  /* Nav shadow --------------------------------------------------- */
  const nav = document.getElementById("nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Reveal on scroll --------------------------------------------- */
  if (!reduced && "IntersectionObserver" in window) {
    const targets = document.querySelectorAll(".card, .panel-split, .footrow");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    targets.forEach((el) => {
      el.classList.add("will-reveal");
      observer.observe(el);
    });
  }
})();
