// HH Goa 2026 brand + content system.
// Palette sampled from the official Selection Criteria PDF / hhgoa.com.
// Copy in TIMELINE / RULES / CRITERIA is taken from "The Road to 247" (Selection
// Framework) and the Frame / ID Card Generator task brief so the landing page
// states the real event facts, not invented ones.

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

// Verbatim share caption from the task spec (§7). Hashtag is mandatory: a
// submission without #FrameInGoa in the X post is treated as invalid.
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
  submitForm: 'https://forms.gle/jM5hTaGvsrfEfixPA',
  // 11:59 pm, 13 Aug 2026 IST — the shortlisting-task deadline.
  deadlineISO: '2026-08-13T23:59:00+05:30',
};

// Station names for the hero's drifting dial — the real Open Trials timeline,
// used as radio stations rather than as a content section.
export const TIMELINE = [
  {
    phase: 'Open Trials',
    when: 'August 2026',
    freq: '88.5',
    purpose: 'Skill-based challenges open to everyone. Tasks open one by one, each with its own deadline and its own set of in-person seats.',
    now: true,
  },
  {
    phase: 'Partner Trials',
    when: 'September 2026',
    freq: '94.2',
    purpose: 'Tasks shaped around specific partners, so each partner arrives at the residency with builders matched to what they care about.',
  },
  {
    phase: 'RSVP & Stake',
    when: 'Late September',
    freq: '101.4',
    purpose: 'Selection is not a seat. In the last week of September every member of a team confirms by staking — that locks the seat.',
  },
  {
    phase: 'Residency',
    when: '28–31 October 2026',
    freq: '107.9',
    purpose: '247 builders come together on the sand in Goa to build, ship and launch.',
  },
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
    body: 'Download the PNG, grab a public link, or fire it straight at X with the caption and #FrameInGoa already written in.',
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
