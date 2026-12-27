// The explainer graphics (developer experience page): each plays once when it comes into view, then stays readable.
// "Play again" replays it. Without JavaScript, or with reduced motion, the finished graphic is simply there.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  for (const fig of document.querySelectorAll('[data-explain]')) {
    const again = fig.querySelector('.explain-again');
    const hint = fig.querySelector('.app-hint'); // reservation apps only: how far the button moves down for the hint
    const room = () => { if (hint) fig.style.setProperty('--hint', `${hint.offsetHeight + 7}px`); };
    const play = () => { room(); fig.classList.remove('is-playing'); void fig.offsetWidth; fig.classList.add('is-playing'); };
    room();
    fig.classList.add('is-armed');
    again.hidden = false;
    again.addEventListener('click', play);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); play(); } }, { rootMargin: '0px 0px -25% 0px', threshold: 0.2 });
    io.observe(fig);
  }
}
