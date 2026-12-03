import { lerp } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};

// CAD leader lines in artboard space: anchor ring on the 3D point → nearest edge of the callout box
export class Leaders {
  constructor(svg) {
    this.svg = svg;
    this.items = [];
  }

  add(el, { cls = '' } = {}) {
    const it = { el, path: mk('path', { class: cls }), ring: mk('circle', { r: 0, class: cls }), dot: mk('circle', { r: 0, class: 'fill ' + cls }) };
    this.svg.append(it.path, it.ring, it.dot);
    this.items.push(it);
    this.measure(it);
    return it;
  }

  measure(it) {
    it.x = parseFloat(it.el.style.left) || 0;
    it.y = parseFloat(it.el.style.top) || 0;
    it.w = it.el.offsetWidth;
    it.h = it.el.offsetHeight;
  }

  move(it, x, y) {
    it.x = x;
    it.y = y;
    it.el.style.left = x.toFixed(1) + 'px';
    it.el.style.top = y.toFixed(1) + 'px';
  }

  draw(it, ax, ay, k) {
    if (k <= 0) {
      it.path.setAttribute('d', '');
      it.ring.setAttribute('r', 0);
      it.dot.setAttribute('r', 0);
      return;
    }
    const bx = ax < it.x ? it.x : ax > it.x + it.w ? it.x + it.w : it.x + 12;
    const by = ay < it.y ? it.y : ay > it.y + it.h ? it.y + it.h : it.y + it.h / 2;
    it.path.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} L${lerp(ax, bx, k).toFixed(1)} ${lerp(ay, by, k).toFixed(1)}`);
    for (const [e, r] of [[it.ring, 4.5 * k], [it.dot, 1.8 * k]]) {
      e.setAttribute('cx', ax.toFixed(1));
      e.setAttribute('cy', ay.toFixed(1));
      e.setAttribute('r', r.toFixed(2));
    }
  }

  remeasure() {
    this.items.forEach((it) => {
      it.w = it.el.offsetWidth;
      it.h = it.el.offsetHeight;
    });
  }
}
