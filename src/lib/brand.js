// HH Goa 2026 brand + content system.
// Palette and type sampled from the official brand material / hhgoa.com.

export const COLORS = {
  green: '#0B6839',      // forest green — primary surface
  greenDeep: '#0B4A25',  // deep green — headings on cream, chrome
  greenNight: '#04170C', // near-black green — console body, LCD housing
  yellow: '#FFE100',     // signal yellow — dial scale, display type
  amber: '#FFB300',      // lamp glow, warm accents
  magenta: '#F5057E',    // गोवा badge, needle, accent CTA
  cream: '#F7F5E9',      // bezel / light sections
  ink: '#0A2417',
  lcd: '#06180F',        // readout glass
};

export const FONTS = {
  // The wordmark is the real PNG asset; these stacks are for on-canvas + UI type.
  display: `'Archivo Black', 'Arial Black', system-ui, sans-serif`,
  body: `'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif`,
  mono: `'DM Mono', 'Courier New', ui-monospace, monospace`, // LCD readout
};

// Pre-filled caption for the X intent. The hashtag always travels with it.
export const SHARE_CAPTION =
  'Tuned all the way to SIGNAL 📻 My HH Goa 2026 frequency is locked in. See you on the sand, 28–31 Oct. #FrameInGoa';

export const HASHTAG = '#FrameInGoa';

export const EVENT = {
  name: 'Hacker House Goa',
  edition: '2026',
  dates: '28–31 Oct 2026',
  datesShort: '28–31 OCT',
  location: 'Goa, India',
  seats: 247,
  studio: '2:47PM STUDIO',
  site: 'hhgoa.com',
  siteUrl: 'https://hhgoa.com/',
};

// Decorative station names for the hero's drifting dial. Invented call-outs, not
// event programming — they exist so the dial has something to sweep past.
export const STATIONS = [
  { freq: '88.5', name: 'Signal Chasers' },
  { freq: '92.7', name: 'Barefoot Builders' },
  { freq: '96.1', name: 'Sunset Sessions' },
  { freq: '101.4', name: 'Beach Shack FM' },
  { freq: '104.7', name: 'Midnight Shippers' },
  { freq: '107.9', name: 'Less Noise Radio' },
];

// ---- This tool -------------------------------------------------------------
export const HOW_STEPS = [
  {
    kicker: 'STEP ONE',
    title: 'Drop the photo in',
    body: 'JPG, PNG or straight-off-the-iPhone HEIC. Portrait, landscape, wildly off-centre — the dial crops it for you. Nothing is uploaded.',
    lamp: 'INPUT',
  },
  {
    kicker: 'STEP TWO',
    title: 'Tune the dial',
    body: 'Name and stack in, needle sweeps from NOISE to SIGNAL, and your frequency, call sign and builder title are generated on the spot.',
    lamp: 'TUNING',
  },
  {
    kicker: 'STEP THREE',
    title: 'Go on air',
    body: 'Download the PNG, or fire it straight at X with the caption and #FrameInGoa already written in — the link preview carries your real card.',
    lamp: 'ON AIR',
  },
];

export const ASSETS = {
  wordmark: '/assets/hacker-house.png',
  goaBadge: '/assets/goa_hindi.svg',
  studio: '/assets/2-47.svg',
  sunrise: '/assets/sunrise.png',
  trees: '/assets/footer-trees.png',
  agenda: '/assets/agenda.png',
  details: '/assets/details.png',
  hackers: '/assets/hackers.png',
  xIcon: '/assets/x-icon.svg',
  telegram: '/assets/telegram-icon.svg',
  email: '/assets/email-icon.svg',
};
