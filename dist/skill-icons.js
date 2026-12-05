// The same technique symbol is shared by the loadout, skill catalogue and HUD.
// SVGs are cached by their visual inputs; cooldown updates never rebuild them.
export const HUNTER_VISUALS = {
  jinwoo: { accent:'#bd9aff', rgb:'189, 154, 255', soft:'#e9dcff' },
  haein: { accent:'#f2cf81', rgb:'242, 207, 129', soft:'#fff4d7' },
  jongin: { accent:'#ff995e', rgb:'255, 153, 94', soft:'#ffe0b9' },
  yoonho: { accent:'#bbdde6', rgb:'187, 221, 230', soft:'#eef5ec' },
};

const SYMBOLS = {
  flurry: '<path d="M22 49 43 20 38 40 22 49Zm12 10 26-29-8 22-18 7Z" fill="url(#ink)" stroke="none"/><path d="m20 42-5 10m19-28-8 10m20 21-6 9"/>',
  bolt: '<path d="m22 55 8-22 28-14-14 28-22 8Z" fill="url(#ink)" stroke="none"/><path d="m20 60 27-30m-32 3 10-2m24 31 2-11"/>',
  pierce: '<path d="m46 20 15-4-4 15-29 29-7-7 25-33Z" fill="url(#ink)" stroke="none"/><path d="m17 48 14 14m-5-7-10 10m32-40 8 8"/>',
  sweep: '<path d="M16 56C42 60 64 43 61 19 52 40 35 45 16 56Z" fill="url(#ink)" stroke="none"/><path d="M18 43c15 2 30-6 34-20M25 63c16-1 31-10 37-24"/>',
  pull: '<circle cx="40" cy="40" r="9"/><path d="M17 27c5-10 18-14 27-9m-2-4 2 4-5 2M63 30c6 11 0 23-10 28m5 0-5 0 1-6M38 64c-13 0-22-8-23-18m-2 4 2-4 5 3"/><path d="m40 33 5 7-5 7-5-7 5-7Z" fill="url(#ink)" stroke="none"/>',
  stun: '<path d="M14 40c8-10 17-15 26-15s19 5 26 15c-7 10-17 15-26 15S22 50 14 40Z"/><path d="m40 29 6 11-6 11-6-11 6-11Z" fill="url(#ink)" stroke="none"/><path d="m24 20-4-6m20 5v-7m16 8 4-6m-35 46-5 5m20-4v7m16-8 5 5"/>',
  push: '<path d="M22 21c14 7 23 17 23 19S36 52 22 59M34 17c15 8 25 19 25 23S49 55 34 63"/><path d="m19 34 14 6-14 6V34Z" fill="url(#ink)" stroke="none"/>',
  field: '<ellipse cx="40" cy="48" rx="25" ry="12"/><ellipse cx="40" cy="48" rx="17" ry="7"/><path d="m40 18 8 17-8 9-8-9 8-17Z" fill="url(#ink)" stroke="none"/><path d="M20 30v13m40-13v13m-20 4v18m-25-3 4-3m42 3 4 3"/>',
  command: '<path d="m20 25 9 7 11-15 11 15 9-7-4 22H24l-4-22Z" fill="url(#ink)" stroke="none"/><path d="M24 52h32M30 60h20M40 26v13m-9-2 4 3m14-3-4 3"/>',
  dash: '<path d="m40 20 24 20-24 20 10-20-10-20Z" fill="url(#ink)" stroke="none"/><path d="M15 30h19M10 40h28M15 50h19"/>',
  stealth: '<path d="M19 57c-2-16 4-32 21-41 17 9 23 25 21 41L48 64H32l-13-7Z"/><path d="m25 41 15-12 15 12-5 15H30l-5-15Z" fill="url(#ink)" stroke="none"/><path d="m29 43 7 2m15-2-7 2M15 22l5-7m-5 48 5 3m43-43 4-4"/>',
  swap: '<path d="M17 34a24 24 0 0 1 43-10m-1-9 1 9-10-1M63 46a24 24 0 0 1-43 10m1 9-1-9 10 1"/><path d="m40 27 10 13-10 13-10-13 10-13Z" fill="url(#ink)" stroke="none"/>',
  legion: '<path d="m22 19 8 5 10-12 10 12 8-5-4 17H26l-4-17Z" fill="url(#ink)" stroke="none"/><path d="m40 41 8 7-3 17H35l-3-17 8-7Zm-18 4 7 7-2 11H16l-1-11 7-7Zm36 0 7 7-1 11H53l-2-11 7-7Z"/><path d="M38 51h4m-23 3h5m32 0h5"/>',
  storm: '<path d="M42 16c-20-1-30 15-25 30M63 39c0-16-15-26-29-19M39 64c18-1 29-15 23-29M18 42c1 15 15 24 29 18"/><path d="m39 25 9 13-6 17-10-12 7-18Z" fill="url(#ink)" stroke="none"/><path d="m18 46-4-8m48-3 4 8m-32-23 8-4m5 44-8 4"/>',
  orbit: '<ellipse cx="40" cy="40" rx="27" ry="18" transform="rotate(-35 40 40)"/><path d="m40 27 7 13-7 13-7-13 7-13ZM17 40l10 5-12 5 2-10Zm41-17 5 10 3-14-8 4Z" fill="url(#ink)" stroke="none"/>',
  bleed: '<path d="M27 18 18 59l16-28-7-13Zm15 1L31 64l18-30-7-15Zm15 3L45 64l18-28-6-14Z" fill="url(#ink)" stroke="none"/>',
  chain: '<path d="m22 21 13 9-9 15-13-9 9-15Zm32 15 13 9-9 15-13-9 9-15Z"/><path d="m29 38 23 5M16 55l10 7m29-44 10 7"/><path d="m41 29 4 10 9 4-10 3-4 10-3-11-10-4 10-3 4-9Z" fill="url(#ink)" stroke="none"/>',
  burst: '<path d="m40 14 5 16 16-8-8 15 14 7-18 3 4 18-13-12-13 12 4-18-18-3 14-7-8-15 16 8 5-16Z" fill="url(#ink)" stroke="none"/><circle cx="40" cy="41" r="7" stroke="#111521"/>',
  guard: '<path d="M40 15 61 23v18c0 13-11 20-21 25-10-5-21-12-21-25V23l21-8Z"/><path d="m40 24 12 5v12c0 8-6 13-12 17-6-4-12-9-12-17V29l12-5Z" fill="url(#ink)" stroke="none"/><path d="M40 31v18m-8-10h16" stroke="#151720"/>',
  counter: '<path d="M31 19 50 26v17c-2 11-11 17-19 21-10-5-18-12-19-23V26l19-7Z"/><path d="m52 17 12-2-3 12-28 27-6-6 25-31Z" fill="url(#ink)" stroke="none"/><path d="m24 44 14 14"/>',
  haste: '<path d="m42 16 18 10-18 32 4-21-21 12 17-33Z" fill="url(#ink)" stroke="none"/><path d="M17 28h15M12 39h12m-8 15h11m5 11 7-1"/>',
  volley: '<path d="m17 22 12 8-3 30-9-13V22Zm17-7 12 9-1 42-11-15V15Zm18 8 12 8-5 29-7-12V23Z" fill="url(#ink)" stroke="none"/><path d="m15 62 7 4m15 4h10m8-5 8-4"/>',
  meteor: '<path d="m57 15-8 15m16-8L51 36M41 18 30 35"/><path d="M45 33c10 4 11 17 3 24-8 8-22 3-24-7-2-8 4-17 12-18l22-17-13 18Z" fill="url(#ink)" stroke="none"/><path d="M29 46c-2 5 2 9 7 10M17 61l-5 4m14 1-1 5m30-9 6 4"/>',
  fireball: '<path d="M42 14c5 16-2 19-2 26 8-2 12-8 12-14 15 14 14 28 3 36-10 8-28 5-34-6-7-13 3-24 12-30-1 7 0 9 3 11 5-7 8-13 6-23Z" fill="url(#ink)" stroke="none"/><path d="M36 49c-8 8-4 15 3 15 8 0 12-7 5-16l-5 7-3-6Z" stroke="#18202b"/>',
  wall: '<path d="M18 62V37l8-17 7 18v24m-1 0V35l9-22 8 23v26m0 0V37l7-17 8 17v25M13 65h55"/><path d="m22 55 4-15 4 15h-8Zm15 0 4-20 4 20h-8Zm15 0 4-15 4 15h-8Z" fill="url(#ink)" stroke="none"/>',
  mine: '<ellipse cx="40" cy="52" rx="25" ry="11"/><path d="M24 52 28 38h24l4 14-16 7-16-7Z"/><path d="m40 14 4 12 10 4-10 3-4 12-4-12-10-3 10-4 4-12Z" fill="url(#ink)" stroke="none"/>',
  vortex: '<path d="M56 21c-10-6-27-5-34 9-10 22 14 36 29 26 11-7 9-22-2-26-9-3-17 5-12 13 3 5 10 3 11-1M60 15l-4 6-7-1M21 63c13 9 29 4 39-7"/><path d="m17 22 6 9-10-3 4-6Zm44 29 5 9-11-2 6-7Z" fill="url(#ink)" stroke="none"/>',
  ignite: '<path d="M41 15c4 11 1 17-3 24 7-1 11-6 12-12 14 12 10 28 0 33-10 6-24 0-25-11-1-10 7-18 16-34Z" fill="url(#ink)" stroke="none"/><path d="m13 34 7 3m-3 18 6-3m35-14 9-4m-8 20 7 4M39 65v6"/>',
  charge: '<path d="m40 15 15 25-15 25-15-25 15-25Z"/><path d="m43 25-12 18h10l-4 13 13-20H39l4-11Z" fill="url(#ink)" stroke="none"/><path d="M17 31c-3 7-2 15 2 21m44-22c3 7 2 15-2 21"/>',
  drain: '<path d="M40 15c-7 13-20 24-20 35 0 11 9 17 20 17s20-6 20-17c0-11-13-22-20-35Z"/><path d="m43 30-10 18h9l-4 14 13-21h-9l1-11Z" fill="url(#ink)" stroke="none"/>',
  roar: '<path d="m25 23-3-9 12 8h12l12-8-3 9 6 13-7 24-14 8-14-8-7-24 6-13Z"/><path d="m27 35 8 3m18-3-8 3m-10 9 5-4 5 4-5 5-5-5Zm-6 8 6 7 5-6 5 6 6-7"/><path d="M12 31c-5 6-5 16 0 22m56-22c5 6 5 16 0 22"/>',
  transform: '<path d="m19 19 15 6h12l15-6-4 16 5 9-11 16-11 7-11-7-11-16 5-9-4-16Z"/><path d="m27 33 8 7-9-2m27-5-8 7 9-2M30 47l10-6 10 6-10 12-10-12Z" fill="url(#ink)" stroke="none"/><path d="M40 23v10m-6-10 2 8m10-8-2 8m-18 14 7 4m21-4-7 4"/>',
};
SYMBOLS.domain = SYMBOLS.field;
SYMBOLS.focus = '<path d="M40 15v10m0 30v10M15 40h10m30 0h10"/><circle cx="40" cy="40" r="18"/><path d="m40 28 7 12-7 12-7-12 7-12Z" fill="url(#ink)" stroke="none"/><path d="m20 20 7 7m26 26 7 7m0-40-7 7M27 53l-7 7"/>';

const PASSIVE_SYMBOLS = {
  power:'flurry', critical:'pierce', impact:'burst', vitality:'drain', armor:'guard', reach:'sweep',
  movement:'dash', dodge:'dash', phantom:'stealth', mana:'charge', rage:'roar', firechain:'chain',
  magnet:'pull', recovery:'drain',
};
const icons = new Map();

export function skillIconURL(skill, hunter = skill?.hunter || 'jinwoo') {
  const theme = HUNTER_VISUALS[hunter] || HUNTER_VISUALS.jinwoo;
  const pattern = skill?.pattern || 'flurry';
  const symbol = SYMBOLS[pattern] ? pattern : PASSIVE_SYMBOLS[pattern] || 'flurry';
  const ultimate = (skill?.slot || skill?.key) === 'r';
  const evolved = Boolean(skill?.evolved);
  const id = `${hunter}:${symbol}:${ultimate}:${evolved}`;
  if (icons.has(id)) return icons.get(id);
  let glyph = SYMBOLS[symbol];
  if (hunter === 'yoonho' && ['flurry','sweep','pierce'].includes(symbol)) glyph = SYMBOLS.bleed;
  const edge = ultimate ? '#d9bc7d' : theme.accent;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
    <defs>
      <linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#252236"/><stop offset="1" stop-color="#0d101c"/></linearGradient>
      <linearGradient id="ink" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${theme.soft}"/><stop offset=".55" stop-color="${theme.accent}"/><stop offset="1" stop-color="${theme.accent}" stop-opacity=".45"/></linearGradient>
      <radialGradient id="halo"><stop stop-color="${theme.accent}" stop-opacity=".25"/><stop offset="1" stop-color="${theme.accent}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="1" y="1" width="78" height="78" rx="13" fill="url(#base)" stroke="${edge}" stroke-opacity=".58"/>
    <rect x="5" y="5" width="70" height="70" rx="9" stroke="${edge}" stroke-opacity=".12"/>
    <circle cx="40" cy="39" r="34" fill="url(#halo)"/>
    <path d="M8 20V12a4 4 0 0 1 4-4h8m40 0h8a4 4 0 0 1 4 4v8M8 60v8a4 4 0 0 0 4 4h8m40 0h8a4 4 0 0 0 4-4v-8" stroke="${edge}" stroke-opacity=".65" stroke-width="1.25"/>
    <g stroke="${theme.soft}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
    ${evolved ? `<path d="m65 7 5 6-5 6-5-6 5-6Z" fill="${theme.soft}" stroke="${theme.accent}" stroke-width="1.5"/>` : ''}
  </svg>`;
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  icons.set(id, url);
  return url;
}
