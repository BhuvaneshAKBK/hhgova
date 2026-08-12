// Deterministic identity generators: station name, FM frequency, call sign,
// builder title, licence serial and a per-builder waveform.
//
// Everything is derived from (name + stack) via FNV-1a, so the same input always
// produces the same card — a builder can come back tomorrow and re-mint the
// exact same identity.

function hashStr(s) {
  let h = 2166136261 >>> 0;
  const str = (s || '').toLowerCase();
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// Small deterministic PRNG (mulberry32) seeded from a hash — used for waveforms
// and barcodes so each card carries a unique but stable fingerprint.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Maps a stack/role keyword to a themed station name.
const STACK_STATIONS = [
  { keys: ['full', 'stack', 'fullstack'], name: 'FULL-STACK FREQUENCY' },
  { keys: ['front', 'ui', 'ux', 'design', 'designer', 'figma'], name: 'DESIGN WAVELENGTH' },
  { keys: ['back', 'api', 'server', 'infra', 'devops', 'platform', 'cloud', 'sre'], name: 'BACKBONE BROADCAST' },
  { keys: ['ai', 'ml', 'data', 'llm', 'model', 'agent', 'nlp'], name: 'NEURAL NETWORK NOISE' },
  { keys: ['mobile', 'ios', 'android', 'app', 'flutter', 'swift', 'kotlin'], name: 'POCKET SIGNAL' },
  { keys: ['product', 'pm', 'founder', 'ceo', 'lead', 'bizdev'], name: 'PRIME TIME PRODUCT' },
  { keys: ['security', 'sec', 'crypto', 'blockchain', 'web3', 'solidity'], name: 'ENCRYPTED CHANNEL' },
  { keys: ['game', 'graphics', 'gl', 'shader', '3d', 'unity', 'unreal'], name: 'RENDER RADIO' },
  { keys: ['growth', 'market', 'community', 'ops', 'content'], name: 'AMPLITUDE MODULATION' },
  { keys: ['hardware', 'embedded', 'iot', 'robot', 'firmware'], name: 'SHORTWAVE WORKSHOP' },
  { keys: ['qa', 'test', 'sdet'], name: 'QUALITY CONTROL BAND' },
  { keys: ['student', 'learn', 'intern', 'grad'], name: 'RISING TRANSMISSION' },
];

const FALLBACK_STATIONS = [
  'BUILDER BANDWIDTH',
  'SIGNAL SEEKER',
  'CLEAR CHANNEL',
  'PEAK TRANSMISSION',
  'OPEN FREQUENCY',
];

// The "fun generated field" the brief asks for: a builder title.
// Adjective + noun, both picked deterministically from the hash.
const TITLE_A = [
  'MIDNIGHT', 'BAREFOOT', 'MONSOON', 'HIGH-GAIN', 'LOW-LATENCY', 'SALTWATER',
  'OVERCLOCKED', 'FEEDBACK', 'LONGWAVE', 'SUNRISE', 'STATIC-PROOF', 'FIRST-TAKE',
  'DUAL-BAND', 'CAFFEINATED', 'ANALOG', 'RELENTLESS',
];
const TITLE_B = [
  'SHIPPER', 'OPERATOR', 'ARCHITECT', 'TINKERER', 'BROADCASTER', 'DEBUGGER',
  'PROTOTYPER', 'SIGNAL CHASER', 'DIAL TWISTER', 'DEMO WRANGLER', 'ROADIE',
  'TRANSMITTER', 'BENCH ENGINEER', 'FREQUENCY HUNTER',
];

export function builderClass(stack) {
  const s = (stack || '').toLowerCase();
  for (const st of STACK_STATIONS) {
    if (st.keys.some((k) => s.includes(k))) return st.name;
  }
  const h = hashStr(stack || 'builder');
  return FALLBACK_STATIONS[h % FALLBACK_STATIONS.length];
}

export function builderTitle(name, stack) {
  const h = hashStr((name || '') + '~' + (stack || '') + '~title');
  const a = TITLE_A[h % TITLE_A.length];
  const b = TITLE_B[(h >>> 7) % TITLE_B.length];
  return `${a} ${b}`;
}

// FM-style frequency in the 88.0–107.9 band, deterministic from name + stack.
// Returned both as a display string and as a number so the dial needle can sit
// at the builder's actual frequency.
export function frequencyValue(name, stack) {
  const h = hashStr((name || '') + '|' + (stack || ''));
  const whole = 88 + (h % 20);      // 88..107
  const dec = (h >>> 5) % 10;       // .0 ..9  (unsigned shift — signed >> can go negative)
  return whole + dec / 10;
}

export function frequency(name, stack) {
  return `${frequencyValue(name, stack).toFixed(1)} FM`;
}

// Ham-radio-style call sign, e.g. VU2-HHG-BLD. VU = India's ITU prefix.
export function callSign(name, stack) {
  const alpha = (str) => (str || '').toUpperCase().replace(/[^A-Z]/g, '');
  const n = alpha(name);
  const s = alpha(stack);
  const seed = hashStr(name + stack + 'callsign');
  const suffix = ((n.slice(0, 2) + s.slice(0, 1)) || 'HHG').padEnd(3, 'X').slice(0, 3);
  const num = 2 + (seed % 8); // 2..9
  return `VU${num}-HHG-${suffix}`;
}

// Broadcast licence serial printed on the card chrome.
export function licence(name, stack) {
  const h = hashStr((name || '') + (stack || '') + 'licence');
  return `HHG-26-${String(h % 10000).padStart(4, '0')}`;
}

export function makeCardData(person = {}) {
  const name = (person.name || '').trim();
  const stack = (person.stack || '').trim();
  return {
    name: name || 'BUILDER',
    stack: stack || 'HACKER',
    hasName: !!name,
    station: builderClass(stack),
    title: builderTitle(name, stack),
    frequency: frequency(name, stack),
    frequencyValue: frequencyValue(name, stack),
    callSign: callSign(name, stack),
    licence: licence(name, stack),
    seed: hashStr(name + '::' + stack),
  };
}

export function safeFilename(mode, label) {
  const slug =
    (label || 'builder')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'builder';
  return `hhgoa26-${mode}-${slug}.png`;
}
