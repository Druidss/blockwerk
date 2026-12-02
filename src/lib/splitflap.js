// T5 · Split-Flap digits: every cell has a static top/bottom half and two leaves that fold over the hinge.
export class SplitFlap {
  constructor(el, n = 8, orangeFrom = 6) {
    this.cells = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'flap' + (i >= orangeFrom ? ' or' : '');
      c.innerHTML = '<span class="fd up"></span><span class="fd lo"></span><span class="fd lu"></span><span class="fd ll"></span><i class="seam"></i>';
      el.appendChild(c);
      const [up, lo, lu, ll] = c.querySelectorAll('.fd');
      this.cells.push({ up, lo, lu, ll, d: '' });
    }
  }

  set(str, animate = true) {
    [...str].forEach((d, i) => {
      const cell = this.cells[i];
      if (cell && cell.d !== d) this.flip(cell, d, animate);
    });
  }

  flip(cell, d, animate) {
    const old = cell.d;
    cell.d = d;
    cell.lu.getAnimations().forEach((a) => a.cancel());
    cell.ll.getAnimations().forEach((a) => a.cancel());
    if (!animate || !old) {
      cell.up.textContent = cell.lo.textContent = cell.lu.textContent = cell.ll.textContent = d;
      cell.lu.style.visibility = cell.ll.style.visibility = 'hidden';
      return;
    }
    cell.up.textContent = d;
    cell.lo.textContent = old;
    cell.lu.textContent = old;
    cell.ll.textContent = d;
    cell.lu.style.visibility = cell.ll.style.visibility = 'visible';
    const D = 70;
    cell.lu.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: D / 2, easing: 'ease-in', fill: 'forwards' });
    const a = cell.ll.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: D / 2, delay: D / 2, easing: 'ease-out', fill: 'both' });
    a.onfinish = () => {
      cell.lo.textContent = d;
      cell.lu.style.visibility = cell.ll.style.visibility = 'hidden';
    };
  }
}
