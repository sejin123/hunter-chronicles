// Cosmetic phases follow simulation events. Counts specify strokes or embers,
// while the simulation supplies timing, hit contacts, and footprint dimensions.
export const HUNTER_VFX = {
  jinwoo: {
    palette: { family: 'shadow', core: '#f7eeff', glow: '#be87ff', shadow: '#210d38', secondary: '#adceef', accent: '#688bff' },
    skills: {
      q1: {
        active: { kind: 'slash', variant: 'cross', tone: 'secondary', width: 2 },
        hit: { kind: 'slash', tone: 'secondary', width: 1.2 },
      },
      q2: {
        travel: { kind: 'bolt', tone: 'accent', width: 2 },
        hit: { kind: 'burst', tone: 'secondary', count: 3, width: 1.1 },
      },
      q3: {
        active: { kind: 'beam', tone: 'secondary', width: 1.5 },
        hit: { kind: 'slash', tone: 'secondary', width: 1 },
      },
      q4: {
        active: { kind: 'fan', variant: 'crescent', count: 3, width: 4 },
        hit: { kind: 'slash', variant: 'crescent', width: 1.7 },
      },
      q5: {
        field: { kind: 'line', variant: 'crack', tone: 'secondary', width: 1.2 },
        hit: { kind: 'burst', variant: 'crack', tone: 'secondary', count: 5, width: 1.4 },
      },
      w1: {
        active: { kind: 'ring', variant: 'inward', count: 2, width: 2 },
        travel: { kind: 'link', variant: 'inward', width: 2.1 },
      },
      w2: {
        active: { kind: 'ring', count: 1, width: 1.8 },
        status: { kind: 'mark', variant: 'reserved', width: 1.3 },
      },
      w3: {
        active: { kind: 'fan', variant: 'crescent', count: 3, width: 3 },
        travel: { kind: 'dash', tone: 'secondary', width: 2 },
        hit: { kind: 'burst', count: 3, width: 1.6 },
      },
      w4: {
        field: { kind: 'zone', variant: 'ghost', count: 7, width: 2 },
        hit: { kind: 'embers', count: 3, width: 1.3 },
        status: { kind: 'veil', variant: 'ghost', width: 1.5 },
      },
      w5: {
        cast: { kind: 'shield', variant: 'cross', tone: 'secondary', width: 1.8 },
        hit: { kind: 'slash', variant: 'cross', tone: 'core', width: 2 },
        status: { kind: 'mark', tone: 'secondary', width: 1.2 },
      },
      e1: {
        cast: { kind: 'portal', variant: 'crack', width: 2 },
        active: { kind: 'summon', variant: 'ghost', width: 2.8 },
        hit: { kind: 'slash', variant: 'ghost', width: 1.7 },
        status: { kind: 'veil', variant: 'ghost', width: 1.4 },
      },
      e2: {
        travel: { kind: 'dash', variant: 'parallel', tone: 'secondary', count: 3, width: 1.7 },
        hit: { kind: 'slash', tone: 'secondary', width: 2 },
      },
      e3: {
        cast: { kind: 'veil', variant: 'ghost', tone: 'secondary', width: 1.2 },
        status: { kind: 'veil', variant: 'ghost', tone: 'secondary', width: 1.3 },
        hit: { kind: 'slash', tone: 'core', width: 1.9 },
      },
      e4: {
        travel: { kind: 'portal', variant: 'crack', width: 2.2 },
        active: { kind: 'burst', variant: 'cross', count: 4, width: 2 },
        hit: { kind: 'slash', variant: 'cross', width: 1.5 },
      },
      e5: {
        field: { kind: 'veil', variant: 'ghost', width: 1.9 },
        travel: { kind: 'dash', variant: 'ghost', count: 2, width: 1.5 },
        hit: { kind: 'burst', variant: 'crack', count: 5, width: 1.6 },
      },
      r1: {
        cast: { kind: 'portal', variant: 'inward', count: 4, width: 2 },
        active: { kind: 'summon', variant: 'ghost', width: 3.2 },
        hit: { kind: 'slash', variant: 'crescent', width: 2.2 },
        status: { kind: 'mark', variant: 'ghost', width: 1.8 },
      },
      r2: {
        active: { kind: 'ring', variant: 'orbit', count: 4, width: 3.5 },
        hit: { kind: 'slash', variant: 'crescent', width: 2.5 },
      },
      r3: {
        cast: { kind: 'runes', variant: 'parallel', count: 5, width: 2.1 },
        active: { kind: 'summon', variant: 'parallel', width: 3.5 },
        hit: { kind: 'slash', variant: 'ghost', width: 2.6 },
        status: { kind: 'veil', variant: 'ghost', width: 1.7 },
      },
      r4: {
        status: { kind: 'mark', variant: 'reserved', tone: 'secondary', width: 1.7 },
        travel: { kind: 'dash', variant: 'ghost', width: 2.5 },
        hit: { kind: 'slash', variant: 'cross', width: 3.4 },
      },
      r5: {
        cast: { kind: 'runes', width: 2 },
        travel: { kind: 'pillar', variant: 'ghost', width: 2.8 },
        active: { kind: 'ring', variant: 'crack', count: 2, width: 2.6 },
        hit: { kind: 'burst', variant: 'crack', count: 6, width: 2.5 },
      },
    },
  },
  haein: {
    palette: { family: 'sword', core: '#fffced', glow: '#ffd069', shadow: '#57331e', secondary: '#f4b977', accent: '#fff2b3' },
    skills: {
      q1: {
        active: { kind: 'slash', variant: 'parallel', width: 1.7 },
        hit: { kind: 'burst', tone: 'core', count: 3, width: 1.4 },
      },
      q2: {
        active: { kind: 'beam', width: 2 },
        hit: { kind: 'slash', variant: 'parallel', tone: 'core', width: 1.4 },
      },
      q3: {
        active: { kind: 'fan', variant: 'crescent', count: 1, width: 4 },
        hit: { kind: 'burst', count: 4, width: 1.4 },
      },
      q4: {
        active: { kind: 'slash', variant: 'cross', count: 2, width: 2.3 },
        hit: { kind: 'slash', variant: 'parallel', tone: 'core', width: 1.3 },
      },
      q5: {
        travel: { kind: 'bolt', variant: 'return', width: 2.4 },
        active: { kind: 'beam', variant: 'return', width: 2.2 },
        hit: { kind: 'burst', count: 4, width: 1.2 },
      },
      w1: {
        active: { kind: 'ring', variant: 'orbit', count: 2, width: 3 },
        hit: { kind: 'slash', variant: 'crescent', width: 1.9 },
      },
      w2: {
        cast: { kind: 'ring', variant: 'inward', count: 1, width: 1.2 },
        active: { kind: 'burst', count: 8, width: 2.9 },
        hit: { kind: 'burst', tone: 'core', count: 4, width: 1.6 },
      },
      w3: {
        cast: { kind: 'shield', variant: 'crescent', width: 2.6 },
        status: { kind: 'shield', variant: 'crescent', width: 1.8 },
        hit: { kind: 'burst', tone: 'core', count: 4, width: 1.5 },
      },
      w4: {
        field: { kind: 'zone', variant: 'vertical', count: 8, width: 1.6 },
        hit: { kind: 'embers', tone: 'accent', count: 3, width: 1.2 },
      },
      w5: {
        field: { kind: 'line', variant: 'reserved', width: 1.25 },
        active: { kind: 'line', variant: 'vertical', count: 7, width: 2.9 },
        hit: { kind: 'slash', variant: 'vertical', tone: 'core', width: 1.6 },
      },
      e1: {
        travel: { kind: 'dash', variant: 'parallel', count: 3, width: 3.8 },
        hit: { kind: 'slash', tone: 'core', width: 1.7 },
      },
      e2: {
        cast: { kind: 'shield', variant: 'reserved', width: 1.6 },
        status: { kind: 'mark', variant: 'reserved', width: 1.2 },
        active: { kind: 'beam', width: 2.2 },
        hit: { kind: 'burst', tone: 'core', count: 5, width: 1.8 },
      },
      e3: {
        cast: { kind: 'ring', variant: 'crescent', count: 1, width: 1.9 },
        status: { kind: 'dash', variant: 'parallel', count: 2, width: 1.2 },
      },
      e4: {
        active: { kind: 'veil', variant: 'ghost', tone: 'secondary', count: 2, width: 1.5 },
        hit: { kind: 'slash', tone: 'core', width: 2.1 },
      },
      e5: {
        travel: { kind: 'dash', variant: 'return', tone: 'secondary', width: 1.6 },
        active: { kind: 'slash', variant: 'cross', width: 2.5 },
        hit: { kind: 'burst', tone: 'core', count: 3, width: 1.6 },
      },
      r1: {
        active: { kind: 'ring', variant: 'orbit', count: 3, width: 4.2 },
        hit: { kind: 'slash', variant: 'crescent', width: 2.9 },
      },
      r2: {
        travel: { kind: 'bolt', variant: 'parallel', tone: 'accent', width: 2.5 },
        active: { kind: 'beam', width: 2 },
        hit: { kind: 'burst', tone: 'core', count: 4, width: 1.7 },
      },
      r3: {
        cast: { kind: 'ring', variant: 'inward', count: 2, width: 1.6 },
        active: { kind: 'pillar', variant: 'vertical', count: 3, width: 4 },
        hit: { kind: 'burst', tone: 'core', count: 5, width: 2.1 },
      },
      r4: {
        cast: { kind: 'mark', variant: 'chain', width: 1.8 },
        travel: { kind: 'link', variant: 'chain', width: 2.9 },
        active: { kind: 'beam', variant: 'chain', width: 2.4 },
        hit: { kind: 'slash', variant: 'cross', tone: 'core', width: 2.3 },
      },
      r5: {
        cast: { kind: 'line', variant: 'reserved', tone: 'secondary', width: 1.3 },
        active: { kind: 'beam', tone: 'core', width: 4.6 },
        hit: { kind: 'slash', variant: 'parallel', tone: 'core', width: 2.4 },
      },
    },
  },
  yoonho: {
    palette: { family: 'beast', core: '#fff0cc', glow: '#fbb274', shadow: '#4f2a1a', secondary: '#a7d1e7', accent: '#b72d42' },
    skills: {
      q1: {
        active: { kind: 'claw', variant: 'parallel', count: 3, width: 2.6 },
        hit: { kind: 'claw', variant: 'talon', count: 3, width: 1.8 },
        status: { kind: 'claw', variant: 'talon', tone: 'accent', count: 1, width: 1.5 },
      },
      q2: {
        active: { kind: 'claw', variant: 'cross', count: 2, width: 2.5 },
        hit: { kind: 'claw', variant: 'talon', count: 2, width: 1.6 },
      },
      q3: {
        cast: { kind: 'ring', variant: 'reserved', width: 1.4 },
        active: { kind: 'burst', variant: 'crack', count: 7, width: 3.4 },
        hit: { kind: 'burst', variant: 'crack', count: 4, width: 1.7 },
      },
      q4: {
        active: { kind: 'claw', variant: 'crescent', count: 2, width: 2.3 },
        travel: { kind: 'link', variant: 'inward', tone: 'accent', width: 2.4 },
        hit: { kind: 'claw', tone: 'accent', count: 1, width: 2 },
      },
      q5: {
        active: { kind: 'claw', variant: 'uppercut', count: 2, width: 3.1 },
        hit: { kind: 'claw', variant: 'uppercut', count: 1, width: 2.3 },
        status: { kind: 'mark', variant: 'crack', width: 1.4 },
      },
      w1: {
        active: { kind: 'ring', variant: 'vertical', count: 3, width: 2.5 },
        hit: { kind: 'burst', count: 3, width: 1.6 },
        status: { kind: 'mark', variant: 'crack', width: 1.6 },
      },
      w2: {
        cast: { kind: 'shield', variant: 'parallel', tone: 'secondary', count: 3, width: 2.3 },
        status: { kind: 'shield', variant: 'parallel', tone: 'secondary', width: 1.7 },
        hit: { kind: 'burst', tone: 'secondary', count: 4, width: 2.2 },
      },
      w3: {
        cast: { kind: 'mark', variant: 'talon', width: 1.7 },
        status: { kind: 'dash', variant: 'talon', count: 2, width: 1.5 },
      },
      w4: {
        active: { kind: 'ring', variant: 'inward', count: 3, width: 2.1 },
        travel: { kind: 'dash', variant: 'inward', tone: 'glow', count: 2, width: 2 },
      },
      w5: {
        field: { kind: 'zone', variant: 'talon', count: 7, width: 1.9 },
        status: { kind: 'mark', variant: 'talon', width: 1.7 },
      },
      e1: {
        travel: { kind: 'dash', variant: 'parallel', count: 4, width: 3.8 },
        hit: { kind: 'burst', variant: 'talon', count: 4, width: 2.1 },
      },
      e2: {
        cast: { kind: 'claw', variant: 'talon', count: 2, width: 2.3 },
        active: { kind: 'ring', variant: 'inward', count: 1, width: 2.4 },
        status: { kind: 'claw', variant: 'talon', count: 2, width: 1.8 },
      },
      e3: {
        active: { kind: 'burst', variant: 'crack', count: 7, width: 2.6 },
        travel: { kind: 'dash', variant: 'parallel', count: 2, width: 2.2 },
        hit: { kind: 'burst', count: 3, width: 1.5 },
      },
      e4: {
        cast: { kind: 'shield', variant: 'talon', width: 1.9 },
        status: { kind: 'shield', variant: 'talon', width: 1.6 },
        active: { kind: 'claw', variant: 'cross', count: 1, width: 3.4 },
        hit: { kind: 'claw', variant: 'talon', count: 1, width: 2.4 },
      },
      e5: {
        travel: { kind: 'dash', variant: 'crescent', count: 2, width: 1.8 },
        active: { kind: 'burst', variant: 'crack', count: 4, width: 1.7 },
      },
      r1: {
        cast: { kind: 'veil', variant: 'talon', width: 3.1 },
        active: { kind: 'ring', variant: 'vertical', count: 2, width: 3.1 },
        status: { kind: 'claw', variant: 'talon', count: 4, width: 2.5 },
      },
      r2: {
        active: { kind: 'ring', variant: 'parallel', count: 3, width: 4.2 },
        hit: { kind: 'burst', count: 5, width: 2.1 },
        status: { kind: 'mark', variant: 'crack', width: 2 },
      },
      r3: {
        active: { kind: 'claw', variant: 'orbit', count: 4, width: 3.7 },
        hit: { kind: 'claw', variant: 'cross', count: 3, width: 2.3 },
      },
      r4: {
        cast: { kind: 'ring', variant: 'reserved', width: 1.5 },
        travel: { kind: 'dash', variant: 'vertical', width: 3 },
        active: { kind: 'burst', variant: 'crack', count: 8, width: 4.6 },
        hit: { kind: 'burst', variant: 'vertical', count: 5, width: 2.7 },
      },
      r5: {
        travel: { kind: 'link', variant: 'chain', tone: 'accent', width: 3.1 },
        active: { kind: 'dash', variant: 'return', tone: 'secondary', width: 1.5 },
        hit: { kind: 'claw', variant: 'cross', count: 3, width: 2.7 },
      },
    },
  },
  jongin: {
    palette: { family: 'fire', core: '#fff4c0', glow: '#ff8128', shadow: '#461613', secondary: '#ffbc51', accent: '#ff4b26' },
    skills: {
      q1: {
        travel: { kind: 'bolt', count: 3, width: 4.5 },
        active: { kind: 'burst', count: 7, width: 3.3 },
        hit: { kind: 'embers', count: 4, width: 1.7 },
        status: { kind: 'embers', tone: 'accent', count: 3, width: 1.4 },
      },
      q2: {
        active: { kind: 'beam', variant: 'parallel', count: 2, width: 3.4 },
        hit: { kind: 'slash', variant: 'parallel', tone: 'secondary', width: 2 },
      },
      q3: {
        cast: { kind: 'runes', variant: 'reserved', width: 1.5 },
        active: { kind: 'pillar', variant: 'vertical', count: 5, width: 5.4 },
        hit: { kind: 'embers', tone: 'secondary', count: 5, width: 1.6 },
      },
      q4: {
        travel: { kind: 'link', variant: 'chain', width: 3.3 },
        hit: { kind: 'burst', tone: 'secondary', count: 5, width: 1.8 },
      },
      q5: {
        travel: { kind: 'bolt', variant: 'chain', width: 3.6 },
        hit: { kind: 'burst', variant: 'cross', count: 5, width: 2.1 },
      },
      w1: {
        field: { kind: 'line', variant: 'vertical', count: 8, width: 3.8 },
        active: { kind: 'line', variant: 'vertical', count: 8, width: 3.8 },
        hit: { kind: 'embers', count: 4, width: 1.5 },
      },
      w2: {
        cast: { kind: 'shield', variant: 'orbit', width: 2.8 },
        status: { kind: 'shield', variant: 'crescent', width: 2.3 },
        hit: { kind: 'burst', tone: 'core', count: 5, width: 2.3 },
      },
      w3: {
        cast: { kind: 'runes', variant: 'inward', count: 3, width: 1.5 },
        active: { kind: 'burst', variant: 'vertical', count: 7, width: 2.6 },
        hit: { kind: 'burst', tone: 'secondary', count: 4, width: 1.7 },
      },
      w4: {
        field: { kind: 'zone', variant: 'crack', count: 8, width: 2.4 },
        hit: { kind: 'embers', variant: 'crack', count: 4, width: 1.7 },
      },
      w5: {
        field: { kind: 'line', variant: 'refract', count: 4, width: 2.4 },
        travel: { kind: 'bolt', variant: 'return', width: 2.8 },
        hit: { kind: 'burst', variant: 'refract', tone: 'core', count: 3, width: 1.7 },
      },
      e1: {
        active: { kind: 'ring', variant: 'inward', count: 4, width: 3.6 },
        travel: { kind: 'embers', variant: 'inward', count: 5, width: 2 },
        hit: { kind: 'burst', variant: 'inward', count: 5, width: 2.3 },
      },
      e2: {
        cast: { kind: 'ring', variant: 'inward', count: 1, width: 1.7 },
        active: { kind: 'runes', variant: 'crack', count: 4, width: 2.4 },
        hit: { kind: 'burst', count: 8, width: 3.3 },
      },
      e3: {
        active: { kind: 'ring', count: 2, width: 2.5 },
        travel: { kind: 'embers', variant: 'inward', tone: 'secondary', count: 5, width: 2.2 },
        hit: { kind: 'embers', count: 3, width: 1.7 },
      },
      e4: {
        active: { kind: 'fan', variant: 'dragon', count: 5, width: 4.4 },
        hit: { kind: 'embers', tone: 'secondary', count: 5, width: 1.8 },
      },
      e5: {
        travel: { kind: 'link', variant: 'return', width: 2.8 },
        active: { kind: 'beam', variant: 'return', tone: 'secondary', width: 2.3 },
        hit: { kind: 'burst', variant: 'cross', count: 4, width: 2 },
      },
      r1: {
        cast: { kind: 'runes', variant: 'reserved', tone: 'accent', count: 4, width: 1.8 },
        travel: { kind: 'pillar', variant: 'vertical', tone: 'secondary', width: 5.8 },
        active: { kind: 'burst', variant: 'crack', count: 8, width: 5.8 },
        hit: { kind: 'burst', tone: 'core', count: 5, width: 2.6 },
      },
      r2: {
        active: { kind: 'ring', variant: 'vertical', count: 4, width: 4.6 },
        hit: { kind: 'pillar', variant: 'vertical', count: 2, width: 2.3 },
      },
      r3: {
        travel: { kind: 'bolt', variant: 'dragon', count: 3, width: 5.8 },
        active: { kind: 'beam', variant: 'dragon', width: 4.7 },
        hit: { kind: 'embers', variant: 'parallel', count: 5, width: 2.2 },
      },
      r4: {
        cast: { kind: 'line', variant: 'reserved', tone: 'accent', width: 1.4 },
        active: { kind: 'line', variant: 'vertical', count: 8, width: 5.1 },
        hit: { kind: 'pillar', variant: 'vertical', count: 2, width: 2.1 },
      },
      r5: {
        cast: { kind: 'mark', variant: 'reserved', tone: 'secondary', width: 1.8 },
        travel: { kind: 'beam', variant: 'chain', tone: 'core', width: 2.3 },
        active: { kind: 'beam', tone: 'core', width: 2.8 },
        hit: { kind: 'burst', tone: 'core', count: 7, width: 2.7 },
      },
    },
  },
};
