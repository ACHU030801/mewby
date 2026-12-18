// Mewby's drawing on a 64-unit grid. The bubble (floating/Cat.tsx) animates it and the app icon
// (build/make-icons.mjs) renders it still, so both always show the same cat.

export const CAT = {
  head: 'M32 15.5c14.6 0 26 9.2 26 21.6S46.6 59 32 59 6 49.5 6 37.1 17.4 15.5 32 15.5Z',
  earLeft: 'M9.6 31.5 12.4 8.2c.3-2.2 2.4-3 4-1.7L30.5 17.6Z',
  innerEarLeft: 'M14.2 26.4 15.6 12.6 25.3 19.2Z',
  earRight: 'M54.4 31.5 51.6 8.2c-.3-2.2-2.4-3-4-1.7L33.5 17.6Z',
  innerEarRight: 'M49.8 26.4 48.4 12.6 38.7 19.2Z',
  stripes: 'M26.8 19.6 27.9 24.6M32 18.8V24.4M37.2 19.6 36.1 24.6',
  /** Eye centres; every other eye measure is shared. */
  eyes: [22.6, 41.4],
  eye: { cy: 34.2, irisRx: 5.1, irisRy: 5.5, pupilRx: 1.7, pupilRy: 4.1, glintDx: 1.7, glintY: 32, glintR: 1.25 },
  happyEyes: 'M18 36.2Q22.6 30.4 27.2 36.2M36.8 36.2Q41.4 30.4 46 36.2',
  muzzle: { cx: 32, cy: 48.6, rx: 9.6, ry: 6.6 },
  nose: 'M29.7 43.6h4.6c.8 0 1.1.8.6 1.3l-2.2 2.2c-.4.4-1 .4-1.4 0l-2.2-2.2c-.5-.5-.2-1.3.6-1.3Z',
  mouth: 'M32 47.4v1.3m0 0c-.7 1.5-2.6 1.9-3.8.9m3.8-.9c.7 1.5 2.6 1.9 3.8.9',
  whiskers: 'M22 47.2 12.2 45.4M22.2 50 12.6 51M42 47.2 51.8 45.4M41.8 50 51.4 51',
};

/** DESIGN.md colours, as literals for places without the app's CSS. */
export const CAT_COLORS = {
  fur: '#1d2540', // board
  stripe: '#34406b', // cat-stripe
  nose: '#f0a08b', // cat-nose
  tomato: '#e8603f', // tab-tomato
  marigold: '#f2b035', // tab-marigold
  ink: '#121729', // tab-ink
  whiskers: 'rgb(255 255 255 / 0.5)',
};

/** The resting cat as static SVG markup in its 64-unit space (no rim, no motion). */
export function catMarkup(c = CAT_COLORS): string {
  const e = CAT.eye;
  const eyes = CAT.eyes
    .map(
      (cx) =>
        `<ellipse cx="${cx}" cy="${e.cy}" rx="${e.irisRx}" ry="${e.irisRy}" fill="${c.marigold}"/>` +
        `<ellipse cx="${cx}" cy="${e.cy}" rx="${e.pupilRx}" ry="${e.pupilRy}" fill="${c.ink}"/>` +
        `<circle cx="${cx + e.glintDx}" cy="${e.glintY}" r="${e.glintR}" fill="#fff"/>`,
    )
    .join('');
  const m = CAT.muzzle;
  return [
    `<path d="${CAT.earLeft}" fill="${c.fur}"/>`,
    `<path d="${CAT.innerEarLeft}" fill="${c.tomato}"/>`,
    `<path d="${CAT.earRight}" fill="${c.fur}"/>`,
    `<path d="${CAT.innerEarRight}" fill="${c.marigold}"/>`,
    `<path d="${CAT.head}" fill="${c.fur}"/>`,
    `<path d="${CAT.stripes}" fill="none" stroke="${c.stripe}" stroke-width="2" stroke-linecap="round"/>`,
    eyes,
    `<ellipse cx="${m.cx}" cy="${m.cy}" rx="${m.rx}" ry="${m.ry}" fill="#fff"/>`,
    `<path d="${CAT.nose}" fill="${c.nose}"/>`,
    `<path d="${CAT.mouth}" fill="none" stroke="${c.fur}" stroke-width="1.2" stroke-linecap="round"/>`,
    `<path d="${CAT.whiskers}" fill="none" stroke="${c.whiskers}" stroke-width="0.9" stroke-linecap="round"/>`,
  ].join('');
}
