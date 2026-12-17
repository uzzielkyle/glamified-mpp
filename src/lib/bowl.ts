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

const PAPERS: [string, string][] = [['#fffdf8', '#efe6d6'], ['#fff8f8', '#f0dcdf'], ['#fdf6e6', '#eadbb7'], ['#fffdf8', '#e9e1d3']];

function slip(x: number, y: number, rot: number, scale: number, paper: number) {
  const [light, shade] = PAPERS[paper];
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${scale.toFixed(2)})">
<path d="M-17 -8 L16 -10 L17 0 L-16 2Z" fill="${light}" stroke="#b9a37f" stroke-width=".6"/>
<path d="M-16 2 L17 0 L15 9 L-17 10Z" fill="${shade}" stroke="#b9a37f" stroke-width=".6"/>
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

// Colours come from CSS variables (see styles.css), so the bowl follows
// light and dark mode.
const v = (name: string, opacity = 1) => `style="stop-color:var(--${name});stop-opacity:${opacity}"`;

export function bowlSVG() {
  return `<svg viewBox="0 0 400 330" role="img" aria-label="Glass bowl filled with folded question slips">
<defs>
  <radialGradient id="bShadow"><stop offset="0" ${v('bowl-shadow')}/><stop offset="1" ${v('bowl-shadow', 0)}/></radialGradient>
  <linearGradient id="bGlass" x1="0" x2="1">
    <stop offset="0" ${v('bowl-shine', .5)}/><stop offset=".15" ${v('bowl-shine', .12)}/>
    <stop offset=".5" ${v('bowl-shine', .02)}/><stop offset=".85" ${v('bowl-shine', .1)}/>
    <stop offset="1" ${v('bowl-shine', .45)}/></linearGradient>
  <linearGradient id="bGold" x1="0" x2="1"><stop offset="0" ${v('bowl-edge')}/><stop offset=".35" ${v('gold')}/><stop offset=".7" ${v('gold-soft')}/><stop offset="1" ${v('bowl-edge')}/></linearGradient>
  <clipPath id="bInside"><path d="${INSIDE}"/></clipPath>
  <clipPath id="bFront"><path d="${FRONT}"/></clipPath>
  <filter id="bSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>
<ellipse cx="${CX}" cy="304" rx="150" ry="14" fill="url(#bShadow)"/>
<g>
  <path d="M182 258 C186 272 186 280 172 290 L228 290 C214 280 214 272 218 258Z" style="fill:var(--bowl-glass);stroke:var(--bowl-edge)" stroke-width="1"/>
  <ellipse cx="${CX}" cy="293" rx="70" ry="12" style="fill:var(--bowl-glass)" stroke="url(#bGold)" stroke-width="2"/>
</g>
<g>
  <path d="${INSIDE}" style="fill:var(--bowl-inner)" opacity=".9"/>
  <path d="${BACK_RIM}" fill="none" style="stroke:var(--bowl-edge)" stroke-width="1.5" opacity=".7"/>
  <g class="bowl-slips" clip-path="url(#bInside)">${slips()}</g>
  <path d="${FRONT}" fill="url(#bGlass)"/>
  <g clip-path="url(#bFront)" fill="none" stroke-linecap="round">
    <path d="M70 128 C66 170 86 216 124 244" style="stroke:var(--bowl-shine)" stroke-opacity=".7" stroke-width="7" filter="url(#bSoft)"/>
    <path d="M74 134 C72 166 86 200 108 224" style="stroke:var(--bowl-shine)" stroke-width="1.6"/>
    <path d="M336 140 C334 170 322 196 304 214" style="stroke:var(--bowl-shine)" stroke-opacity=".45" stroke-width="5" filter="url(#bSoft)"/>
  </g>
  <path d="${FRONT}" fill="none" style="stroke:var(--bowl-edge)" stroke-width="1.2"/>
  <path d="${FRONT_RIM}" fill="none" stroke="url(#bGold)" stroke-width="4" stroke-linecap="round"/>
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
