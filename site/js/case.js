// Case study pages: sections ease in as you scroll to them. The text is plain HTML throughout,
// so without JavaScript (or with reduced motion) everything is simply visible.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const reveals = [...document.querySelectorAll('.reveal')];

if (reveals.length && !reduceMotion && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  reveals.forEach((r) => io.observe(r));
}

// Screenshots: a slight tilt and sheen under the cursor, and a click shows them full size.
const frames = document.querySelectorAll('.shot-frame');
if (frames.length) {
  const box = document.createElement('dialog');
  box.className = 'lightbox';
  box.innerHTML = '<img alt=""><button type="button" class="lightbox-close" aria-label="Close">×</button>';
  document.body.append(box);
  const big = box.querySelector('img');
  box.addEventListener('click', () => box.close()); // anywhere, including the image, closes it
  for (const f of frames) {
    f.addEventListener('click', () => {
      const img = f.querySelector('img');
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      box.showModal();
    });
    if (reduceMotion) continue;
    f.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      f.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`);
      f.style.setProperty('--rx', `${((0.5 - y) * 4).toFixed(2)}deg`);
      f.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      f.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });
    f.addEventListener('pointerleave', () => { f.style.setProperty('--rx', '0deg'); f.style.setProperty('--ry', '0deg'); });
  }
}
