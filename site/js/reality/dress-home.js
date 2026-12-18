// The homepage on the other side. Same words, same order, same links; it just isn't behaving.
// Scroll drives the garden deeper (colour warms, architecture bends) and the philosophy paragraphs
// drift in as floating panels. GSAP + ScrollTrigger own this motion; CSS handles the idle bobbing.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function dress({ env }) {
  gsap.registerPlugin(ScrollTrigger);
  const triggers = [];

  // deeper down the page, stranger the world (Level 1 at the top, Level 2 by the end)
  triggers.push(ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => env?.setDepth(self.progress),
  }));

  const tweens = [];
  if (!reduceMotion) {
    // each paragraph floats up out of the garden, tilted, and settles (not quite straight)
    document.querySelectorAll('.statement .stmt').forEach((el, i) => {
      const tilt = i % 2 ? 1 : -1;
      tweens.push(gsap.fromTo(el,
        { y: 90, rotation: tilt * 4, rotationX: 18, transformPerspective: 900, scale: 0.94 },
        { y: 0, rotation: tilt * 0.8, rotationX: 0, scale: 1, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 55%', scrub: 0.8 } }));
    });
  }
  ScrollTrigger.refresh();

  return {
    destroy() {
      for (const t of triggers) t.kill();
      for (const t of tweens) { t.scrollTrigger?.kill(); t.kill(); }
      gsap.set('.statement .stmt', { clearProps: 'transform' });
    },
  };
}
