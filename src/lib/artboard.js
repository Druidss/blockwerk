// Every section is a full-viewport stage with a centred 1440 × 900 artboard (the Figma frame),
// scaled with "contain" so the layout keeps the exact Figma proportions on any desktop size.
export const ART = { W: 1440, H: 900 };
export const art = { s: 1, ox: 0, oy: 0, vw: 1440, vh: 900 };

export function computeArt() {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  const s = Math.min(vw / ART.W, vh / ART.H);
  Object.assign(art, { s, vw, vh, ox: (vw - ART.W * s) / 2, oy: (vh - ART.H * s) / 2 });
  const st = document.documentElement.style;
  st.setProperty('--s', s.toFixed(5));
  st.setProperty('--ox', art.ox.toFixed(2) + 'px');
  st.setProperty('--oy', art.oy.toFixed(2) + 'px');
  return art;
}

// stage px <-> artboard px (stage = viewport-sized section stage)
export const toArt = (x, y) => [(x - art.ox) / art.s, (y - art.oy) / art.s];
export const fromArt = (ax, ay) => [art.ox + ax * art.s, art.oy + ay * art.s];
