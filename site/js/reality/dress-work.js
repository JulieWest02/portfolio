// The work page in the city. The same sections, links and words; scrolling now flies the camera
// down a neon street, and each project's section arrives as you reach its billboard.
// GSAP ScrollTrigger maps the page's scroll to the camera path authored in city.json:
//   top of the page -> the rooftop (behind the lone figure, looking at the moon)
//   welcome         -> dropping into the street
//   project N       -> in front of billboard N
//   the end         -> up toward the moon
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';

export function dress({ env }) {
  gsap.registerPlugin(ScrollTrigger);
  const projects = [...document.querySelectorAll('.project')];
  const keys = projects.length + 3;          // rooftop, street, each billboard, the moon
  let anchors = [];
  const measure = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const at = (el, f = 0.5) => Math.min(1, Math.max(0, (el.getBoundingClientRect().top + scrollY + el.offsetHeight * f - innerHeight / 2) / max));
    const welcome = document.querySelector('.welcome');
    anchors = [[0, 0], [welcome ? at(welcome, 1) : 0.08, 1]];
    projects.forEach((p, i) => anchors.push([at(p, 0.55), i + 2]));
    anchors.push([1, keys - 1]);
    for (let i = 1; i < anchors.length; i++) if (anchors[i][0] <= anchors[i - 1][0]) anchors[i][0] = anchors[i - 1][0] + 0.001;
  };
  const toPath = (s) => {
    for (let i = 1; i < anchors.length; i++) {
      const [s0, k0] = anchors[i - 1], [s1, k1] = anchors[i];
      if (s <= s1) { const t = s1 > s0 ? (s - s0) / (s1 - s0) : 1; return (k0 + (k1 - k0) * t) / (keys - 1); }
    }
    return 1;
  };
  measure();
  const st = ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => env?.setProgress(toPath(self.progress)),
    onRefresh: measure,
  });
  env?.setProgress(toPath(st.progress));
  ScrollTrigger.refresh();
  return { destroy() { st.kill(); } };
}
