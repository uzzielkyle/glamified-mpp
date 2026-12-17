// The crystal question bowl, drawn as inline SVG so it can be animated.
// Slips are laid out with a fixed seed, so the bowl looks the same each visit.

const CX = 200, RIM_Y = 100, RX = 150, RY = 34, BOTTOM = 262;

// Inside of the bowl: the rim opening plus the body below it.
const INSIDE = `M${CX - RX} ${RIM_Y} A${RX} ${RY} 0 0 1 ${CX + RX} ${RIM_Y} C${CX + RX} 190 290 ${BOTTOM} ${CX} ${BOTTOM} C110 ${BOTTOM} ${CX - RX} 190 ${CX - RX} ${RIM_Y}Z`;
// Front glass wall: from the near edge of the rim down around the body.
const FRONT = `M${CX - RX} ${RIM_Y} A${RX} ${RY} 0 0 0 ${CX + RX} ${RIM_Y} C${CX + RX} 190 290 ${BOTTOM} ${CX} ${BOTTOM} C110 ${BOTTOM} ${CX - RX} 190 ${CX - RX} ${RIM_Y}Z`;
const BACK_RIM = `M${CX - RX} ${RIM_Y} A${RX} ${RY} 0 0 1 ${CX + RX} ${RIM_Y}`;
const FRONT_RIM = `M${CX - RX} ${RIM_Y} A${RX} ${RY} 0 0 0 ${CX + RX} ${RIM_Y}`;

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// Half the bowl's inner width at height y, minus a margin.
function halfWidth(y: number) {
  const t = Math.min(1, Math.max(0, (y - RIM_Y) / (BOTTOM - RIM_Y)));
  return RX * Math.sqrt(1 - t * t) - 14;
}

const PAPERS: [string, string][] = [['#fffaf0', '#efe0c2'], ['#fff6f8', '#f1cfd8'], ['#fdf1d2', '#e8cf95'], ['#fffaf0', '#e9dcc4']];

function slip(x: number, y: number, rot: number, scale: number, paper: number) {
  const [light, shade] = PAPERS[paper];
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${scale.toFixed(2)})">
<path d="M-17 -8 L16 -10 L17 0 L-16 2Z" fill="${light}" stroke="#b6955e" stroke-width=".7"/>
<path d="M-16 2 L17 0 L15 9 L-17 10Z" fill="${shade}" stroke="#b6955e" stroke-width=".7"/>
<path d="M-16 2 L17 0" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/></g>`;
}

function slips() {
  const r = rng(20251);
  const out: [number, string][] = [];
  const SURFACE = 118;
  // The body of the pile, seen through the glass.
  for (let i = 0; i < 95; i++) {
    const y = SURFACE + 6 + r() * (BOTTOM - SURFACE - 14);
    const x = CX + (r() * 2 - 1) * halfWidth(y);
    out.push([y + r() * 20, slip(x, y, r() * 360, 0.55 + r() * 0.2, Math.floor(r() * PAPERS.length))]);
  }
  out.sort((a, b) => a[0] - b[0]);
  // The top of the pile, seen through the rim opening.
  const top: [number, string][] = [];
  for (let i = 0; i < 42; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = CX + Math.cos(a) * d * 134;
    const y = SURFACE + Math.sin(a) * d * 22;
    top.push([y, slip(x, y, r() * 360, 0.6 + r() * 0.2, Math.floor(r() * PAPERS.length))]);
  }
  top.sort((a, b) => a[0] - b[0]);
  return [...out, ...top].map(x => x[1]).join('');
}

function facets() {
  const lines: string[] = [];
  for (const t of [-0.82, -0.55, -0.27, 0, 0.27, 0.55, 0.82]) {
    const x1 = CX + RX * t, y1 = RIM_Y + RY * Math.sqrt(1 - t * t);
    lines.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q${(CX + RX * 0.98 * t).toFixed(1)} 200 ${(CX + 62 * t).toFixed(1)} ${BOTTOM - 4}"/>`);
  }
  return lines.join('');
}

export function bowlSVG() {
  return `<svg class="bowl-svg" viewBox="0 0 400 330" role="img" aria-label="Crystal bowl filled with folded question slips">
<defs>
  <radialGradient id="bShadow"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <radialGradient id="bGlow" cx=".5" cy=".75" r=".6"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".35"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient>
  <linearGradient id="bInner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2147" stop-opacity=".55"/><stop offset="1" stop-color="#7a5470" stop-opacity=".35"/></linearGradient>
  <linearGradient id="bGlass" x1="0" x2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".14" stop-color="#fff" stop-opacity=".12"/>
    <stop offset=".5" stop-color="#fff" stop-opacity=".03"/><stop offset=".84" stop-color="#fff" stop-opacity=".1"/>
    <stop offset="1" stop-color="#fff" stop-opacity=".38"/></linearGradient>
  <linearGradient id="bGlassV" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#ffd9e4" stop-opacity="0"/><stop offset="1" stop-color="#ffd9e4" stop-opacity=".22"/></linearGradient>
  <linearGradient id="bGold" x1="0" x2="1"><stop offset="0" stop-color="#9c7330"/><stop offset=".3" stop-color="#f7e09a"/><stop offset=".55" stop-color="#c99a45"/><stop offset=".8" stop-color="#fff0bf"/><stop offset="1" stop-color="#9c7330"/></linearGradient>
  <clipPath id="bInside"><path d="${INSIDE}"/></clipPath>
  <clipPath id="bFront"><path d="${FRONT}"/></clipPath>
  <filter id="bSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>
<ellipse cx="${CX}" cy="306" rx="160" ry="16" fill="url(#bShadow)"/>
<g class="bowl-base">
  <path d="M182 258 C186 272 186 280 172 290 L228 290 C214 280 214 272 218 258Z" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".45"/>
  <ellipse cx="${CX}" cy="293" rx="72" ry="13" fill="#fff" fill-opacity=".14" stroke="url(#bGold)" stroke-width="2.5"/>
  <ellipse cx="${CX}" cy="290" rx="60" ry="8" fill="none" stroke="#fff" stroke-opacity=".35"/>
</g>
<g class="bowl-body">
  <path d="${INSIDE}" fill="url(#bInner)"/>
  <path d="${BACK_RIM}" fill="none" stroke="url(#bGold)" stroke-width="2" opacity=".75"/>
  <g class="bowl-slips" clip-path="url(#bInside)">${slips()}</g>
  <path d="${FRONT}" fill="url(#bGlass)"/>
  <path d="${FRONT}" fill="url(#bGlassV)"/>
  <g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2">${facets()}</g>
  <g clip-path="url(#bFront)">
  <path d="M70 128 C66 170 86 216 124 244" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="7" stroke-linecap="round" filter="url(#bSoft)"/>
  <path d="M74 134 C72 166 86 200 108 224" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2" stroke-linecap="round"/>
  <path d="M336 140 C334 170 322 196 304 214" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round" filter="url(#bSoft)"/>
  </g>
  <path d="${FRONT}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/>
  <path d="${FRONT_RIM}" fill="none" stroke="url(#bGold)" stroke-width="5" stroke-linecap="round"/>
  <path d="${FRONT_RIM}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1" transform="translate(0 -2)"/>
  <g class="glints" fill="#fff">
    <path d="M118 128 l3 -9 3 9 9 3 -9 3 -3 9 -3 -9 -9 -3z"/>
    <path d="M300 122 l2 -6 2 6 6 2 -6 2 -2 6 -2 -6 -6 -2z"/>
  </g>
</g>
</svg>`;
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shake the bowl and lift a slip out of it. Resolves when the slip has risen. */
export function playDraw(bowlEl: HTMLElement, slipEl: HTMLElement): Promise<void> {
  if (reduceMotion()) return Promise.resolve();
  bowlEl.classList.remove('shake');
  void bowlEl.offsetWidth;
  bowlEl.classList.add('shake');
  const shake = new Promise(r => setTimeout(r, 820));
  return shake.then(() => {
    bowlEl.classList.remove('shake');
    slipEl.hidden = false;
    const rise = slipEl.animate([
      { transform: 'translate(-50%, 40px) rotate(-24deg) scale(.55)', opacity: 0 },
      { transform: 'translate(-50%, -10px) rotate(-8deg) scale(.9)', opacity: 1, offset: .35 },
      { transform: 'translate(-50%, -150px) rotate(6deg) scale(1.35)', opacity: 1, offset: .85 },
      { transform: 'translate(-50%, -170px) rotate(0deg) scale(1.5)', opacity: 0 },
    ], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)' });
    return rise.finished.catch(() => {}).then(() => { slipEl.hidden = true; });
  });
}

/** Unfold the question card from a slip. */
export function unfoldCard(card: HTMLElement) {
  if (reduceMotion()) return;
  card.animate([
    { transform: 'perspective(1000px) rotateX(-75deg) scale(.6)', opacity: 0 },
    { transform: 'perspective(1000px) rotateX(12deg) scale(1.02)', opacity: 1, offset: .65 },
    { transform: 'none', opacity: 1 },
  ], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
