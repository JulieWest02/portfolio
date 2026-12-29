// "Beyond Figma: Giving designers ownership of the experience", told as a short motion graphic (about 3.5 seconds, once;
// the shared part is title-motion.js): "Figma" is selected in a design frame, a cursor picks "ownership" up out of it,
// as a blue piece, carries it to its own place in the title and lets go.
import { start } from './title-motion.js';

start(document.querySelector('[data-title-motion]'), ({ words, em, add, go, then, glyph, rise }) => {
  const [beyond, figma, giving, designers, ownership, of, the, experience] = words;
  const box = (word) => { const p = word[0], q = word.at(-1); return { x: p.x, y: p.y, w: q.x + q.w - p.x, h: p.h }; };
  rise(beyond, 0);
  rise(figma, 160);

  // the selection around "Figma" (not its colon)
  const f = box(figma.slice(0, -1)), pad = em * 0.07;
  const frame = add('tm-frame', f.x - pad, f.y + f.h * 0.1, f.w + pad * 2, f.h * 0.92);
  frame.innerHTML = '<i></i><i></i><i></i><i></i>';
  go(frame, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 560, 380);
  rise(giving, 620);
  rise(designers, 760);

  // ownership: a small blue piece inside the frame, then carried to its place
  const PICK = 1220, CARRY = 1000, DROP = PICK + CARRY, o = box(ownership), small = 0.42;
  const dx = f.x + f.w / 2 - (o.x + o.w / 2), dy = f.y + f.h / 2 - (o.y + o.h / 2);
  const word = add('tm-hang', o.x, o.y, o.w, o.h);
  const chip = add('tm-chip', -em * 0.16, o.h * 0.08, o.w + em * 0.32, o.h * 0.98);
  word.append(chip);
  then(chip, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.08, 1.16)' }], DROP + 140, 460);
  ownership.forEach((l) => { const g = glyph(l); g.style.left = `${l.x - o.x}px`; g.style.top = `${l.y - o.y}px`; word.append(g); });
  go(word, [
    { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(${small * 0.8})` },
    { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(${small})`, offset: 0.2 },
    { opacity: 1, transform: `translate(${dx * 0.55 + em * 0.35}px, ${dy * 0.5}px) scale(.8) rotate(-3deg)`, offset: 0.62 },
    { opacity: 1, transform: 'none' },
  ], PICK, CARRY, 'cubic-bezier(.45, .05, .3, 1)');
  // "Figma" steps back while its frame is being used
  then(frame, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.06)' }], DROP - 120, 520);

  // the cursor holds the word by its lower right
  const size = em * 0.42, cx = o.x + o.w * 0.72, cy = o.y + o.h * 0.66;
  const hold = (k, tx, ty) => `translate(${tx + (k - 1) * o.w * 0.22}px, ${ty + (k - 1) * o.h * 0.16}px)`;
  const cursor = add('tm-cursor', cx, cy, size, size);
  cursor.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 2l17 8.5-7.4 2.1L9.3 20z"/></svg>';
  go(cursor, [
    { opacity: 0, transform: `translate(${dx + em * 2.2}px, ${dy + em * 1.1}px)` },
    { opacity: 1, transform: hold(small, dx, dy) },
  ], PICK - 420, 420 + CARRY * 0.2, 'cubic-bezier(.3, .7, .3, 1)');
  then(cursor, [
    { opacity: 1, transform: hold(small, dx, dy) },
    { opacity: 1, transform: hold(0.8, dx * 0.55 + em * 0.35, dy * 0.5), offset: 0.525 },
    { opacity: 1, transform: 'none' },
  ], PICK + CARRY * 0.2, CARRY * 0.8, 'cubic-bezier(.45, .05, .3, 1)');
  then(cursor, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.8)', offset: 0.25 }, { opacity: 1, transform: 'none', offset: 0.5 }, { opacity: 0, transform: `translate(${em * 0.6}px, ${em * 0.5}px)` }], DROP + 40, 760);
  const ring = add('tm-ring', cx - em * 0.4, cy - em * 0.4, em * 0.8, em * 0.8);
  go(ring, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0.8, transform: 'scale(.7)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.6)' }], DROP + 80, 700);

  rise(of, DROP + 160);
  rise(the, DROP + 260);
  rise(experience, DROP + 380);
});
