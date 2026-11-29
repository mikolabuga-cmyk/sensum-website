/* Dense ink stippling, retaining the hero's original glyphs and entrance. */
(() => {
  function initParticleWord(word) {
  if (!word) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const control = document.querySelector('.motion-toggle');
  if (!word.querySelector('.hero-char') && !word.children.length) {
    for (const letter of [...word.textContent]) {
      const span = document.createElement('span');
      span.className = 'hero-char';
      span.textContent = letter;
      word.append(span);
    }
    word.firstChild.remove();
  }
  word.classList.add('particle-word');
  const letters = [...word.querySelectorAll('.hero-char, :scope > span:not(.hero-word)')];
  letters.forEach(letter => letter.classList.add('particle-char'));
  const active = () => !word.classList.contains('footer-word') || word.classList.contains('is-current');
  const layers = letters.map(letter => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    letter.append(canvas);
    return { letter, canvas, ctx: canvas.getContext('2d'), dots: [] };
  });
  if (layers.some(layer => !layer.ctx)) return;
  let visible = true, frame = 0, time = 0, previous = 0, pointer = null;
  const padding = 28;
  const stopped = () => reduced.matches || control?.dataset.paused === 'true';
  function build() {
    word.classList.remove('particle-word--ready');
    for (const layer of layers) {
      const { letter, canvas } = layer;
      const style = getComputedStyle(letter);
      const width = letter.offsetWidth + padding * 2, height = letter.offsetHeight + padding * 2;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      layer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layer.width = width; layer.height = height; layer.color = style.color;
      const mask = document.createElement('canvas');
      mask.width = Math.ceil(width * 2); mask.height = Math.ceil(height * 2);
      const ctx = mask.getContext('2d', { willReadFrequently: true });
      ctx.scale(2, 2);
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = letter.firstChild.textContent;
      const metrics = ctx.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * .8;
      const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * .2;
      ctx.fillText(text, padding, padding + (letter.offsetHeight - ascent - descent) / 2 + ascent);
      const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data;
      const step = Math.max(.65, Math.min(.9, parseFloat(style.fontSize) / 80));
      let seed = 73;
      const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      layer.dots = [];
      for (let y = 1; y < height - 1; y += step) {
        for (let x = 1; x < width - 1; x += step) {
          const px = x + (random() - .5) * step * .8;
          const py = y + (random() - .5) * step * .8;
          if (pixels[(Math.floor(py * 2) * mask.width + Math.floor(px * 2)) * 4 + 3] < 180) continue;
          layer.dots.push({ x: px, y: py, r: step * (.42 + random() * .10), phase: random() * Math.PI * 2, seed: random(), px, py, vx: 0, vy: 0 });
        }
      }
    }
    word.classList.add('particle-word--ready');
    draw(); wake();
  }
  function draw(dt = 1 / 60) {
    const paused = stopped();
    const damp = Math.exp(-15 * dt);
    const radius = Math.min(36, Math.max(18, word.offsetHeight * .38));
    for (const { ctx, canvas, width, height, color, dots } of layers) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const rect = pointer ? canvas.getBoundingClientRect() : null;
      ctx.beginPath();
      for (const dot of dots) {
        const t = time / 1000 * (.85 + dot.seed * .65);
        const amplitude = paused ? 0 : dot.r * 1.3;
        let x = dot.x + amplitude * (.7 * Math.sin(t + dot.phase) + .3 * Math.sin(t * 1.73 - dot.phase));
        let y = dot.y + amplitude * (.7 * Math.cos(t * .81 - dot.phase) + .3 * Math.sin(t * 1.31 + dot.phase));
        if (pointer && !paused && rect.width && rect.height) {
          const dx = x - (pointer.x - rect.left) * width / rect.width;
          const dy = y - (pointer.y - rect.top) * height / rect.height;
          const distance = Math.hypot(dx, dy);
          if (distance < radius) {
            const push = (1 - distance / radius) ** 2;
            x += dx / Math.max(1, distance) * radius * push;
            y += dy / Math.max(1, distance) * radius * push;
          }
        }
        // Same damped spring as the footer: repel gently, then settle home.
        if (paused) { dot.px = x; dot.py = y; dot.vx = dot.vy = 0; }
        else {
          dot.vx = (dot.vx + (x - dot.px) * 125 * dt) * damp;
          dot.vy = (dot.vy + (y - dot.py) * 125 * dt) * damp;
          dot.px += dot.vx * dt; dot.py += dot.vy * dt;
        }
        ctx.moveTo(dot.px + dot.r, dot.py); ctx.arc(dot.px, dot.py, dot.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  function tick(now) {
    frame = 0;
    if (!visible || !active() || document.hidden || stopped()) { previous = 0; return; }
    time += previous ? Math.min(now - previous, 50) : 0;
    const dt = previous ? Math.min((now - previous) / 1000, 1 / 30) : 1 / 60;
    previous = now; draw(dt); frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (!frame && visible && active() && !document.hidden && !stopped()) frame = requestAnimationFrame(tick);
  }
  function release() { pointer = null; if (stopped()) draw(); wake(); }
  word.addEventListener('pointermove', event => {
    if (stopped() || event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY }; wake();
  });
  for (const event of ['pointerleave', 'pointercancel', 'pointerup']) word.addEventListener(event, release);
  window.addEventListener('scroll', release, { passive: true });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(word);
  new ResizeObserver(build).observe(word);
  if (word.classList.contains('footer-word')) {
    new MutationObserver(wake).observe(word, { attributes: true, attributeFilter: ['class'] });
  }
  document.fonts.ready.then(build);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', release);
  if (control) new MutationObserver(release).observe(control, { attributes: true, attributeFilter: ['data-paused'] });
  }
  window.SensumParticleWord = initParticleWord;
  initParticleWord(document.querySelector('.particle-word'));
})();
