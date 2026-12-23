/**
 * Every word on the map. Dates and roles come from Eden's résumé; the early
 * years, the CyberPatriot rankings and Kikaru's user count come from Eden.
 */
import type { LatLon, MapId } from './geo';

export const site = {
  intro: 'Designer, 3D artist and developer from Oahu. A map of the places I’ve lived, and what I made in each.',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

/** stops with a mark floating over them */
export type SiteId = 'craft' | 'cyberpatriot' | 'kikaru' | 'seattle' | 'tokyo' | 'art-code';
export type StopId = 'island' | SiteId | 'likes' | 'contact';

export interface Story {
  title: string;
  /** on the button that opens it */
  open: string;
  meta: string;
  lead: string;
  facts: { value: string; label: string }[];
  sections: { title: string; body: string }[];
  tools: string;
  live?: { label: string; href: string };
}

export interface Stop {
  id: StopId;
  /** short name, used in the navigation and beside the arrow */
  name: string;
  /** big title, one entry per line */
  title: string[];
  /** where and when, on the tag over the title */
  tag?: string;
  line: string;
  map: MapId;
  /** the ground under the mark */
  at?: LatLon;
  /** a landmark in view */
  label?: { text: string; at: LatLon; high?: boolean };
  story?: Story;
}

export const stops: Stop[] = [
  {
    id: 'island',
    name: 'Island',
    title: ['EDEN', 'REDONA'],
    line: 'Designer, 3D artist and developer from Oahu. Pick a place to see what I made there.',
    map: 'oahu',
  },
  {
    id: 'craft',
    name: 'Started young',
    title: ['STARTED', 'YOUNG'],
    tag: 'Oahu, growing up',
    line: 'Graphic design, interface design and 3D modelling. I’ve been building these skills since I was young.',
    map: 'oahu',
    at: [21.5069, -158.1428],
    label: { text: 'Mount Kaʻala', at: [21.5069, -158.1428] },
  },
  {
    id: 'cyberpatriot',
    name: 'CyberPatriot',
    title: ['CYBER', 'PATRIOT'],
    tag: 'Kaiser High School, Honolulu',
    line: 'Early in high school I competed in the Air Force’s youth cyber security program, and earned 1st and 2nd place national rankings.',
    map: 'oahu',
    at: [21.2829, -157.6865],
    label: { text: 'Koko Crater', at: [21.2829, -157.6865] },
  },
  {
    id: 'kikaru',
    name: 'Kikaru',
    title: ['KIKARU'],
    tag: 'Honolulu, 2021–2022',
    line: 'An app for artists to show their work. I designed it, led the build, and grew its community to over 10,000 users.',
    map: 'oahu',
    at: [21.2597, -157.8118],
    label: { text: 'Diamond Head', at: [21.2597, -157.8118] },
    story: {
      title: 'Kikaru',
      open: 'Open the project',
      meta: 'Product design, development and community. Made in Honolulu, 2021–2022',
      lead: 'A portfolio app where the artwork comes first. I led it from the first sketch to a working product, and to more than 10,000 users.',
      facts: [
        { value: '10,000+', label: 'users' },
        { value: '3', label: 'languages' },
        { value: '2021', label: 'started in Honolulu' },
      ],
      sections: [
        { title: 'The interface', body: 'Clean artwork grids and profile pages that keep the attention on the work. I designed every screen and led the build in React Native.' },
        { title: 'The logo', body: 'A K cut into three pieces at 45 degrees. I drew it, then animated it. The arrows, titles and stars on this site all follow the same cut.' },
        { title: 'The community', body: 'I built the community around the app until it passed 10,000 users, and worked directly with artists in Korea and Japan to bring it into their languages.' },
      ],
      tools: 'React Native and Illustrator',
    },
  },
  {
    id: 'seattle',
    name: 'Seattle',
    title: ['SEATTLE'],
    tag: 'RAS International, 2023–2025',
    line: 'I moved here to work, and designed the signage, programs, decks and websites behind four trade associations’ events.',
    map: 'seattle',
    at: [47.6205, -122.3493], // the Space Needle
    label: { text: 'Mount Rainier', at: [46.8523, -121.7603], high: true },
    story: {
      title: 'RAS International',
      open: 'See the work',
      meta: 'Design and operations. Made in Seattle, 2023–2025',
      lead: 'RAS International runs four trade associations in luxury ground transportation. I designed what their members saw, from the sign at the door to the newsletter afterwards.',
      facts: [
        { value: '4', label: 'brands kept consistent' },
        { value: 'Print', label: 'signage and programs' },
        { value: 'Web', label: 'sites and member portals' },
      ],
      sections: [
        { title: 'Events', body: 'Signage, programs and sponsor placements for holiday galas, summer summits and tradeshows, taken from first layout through proofs to the print vendor.' },
        { title: 'Presentations', body: 'Slide decks and meeting materials for the boards of all four associations.' },
        { title: 'Web and email', body: 'Association websites and member portals, and the visuals for their newsletters and campaigns.' },
      ],
      tools: 'Illustrator, Canva, PowerPoint, Squarespace and Mailchimp',
    },
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    title: ['TOKYO'],
    tag: 'Platinum Safety, 2026',
    line: 'I worked from here for the first half of 2026, building Platinum Safety, a training and certification platform.',
    map: 'tokyo',
    at: [35.6586, 139.7454], // Tokyo Tower
    label: { text: 'Mount Fuji', at: [35.3606, 138.7274], high: true },
    story: {
      title: 'Platinum Safety',
      open: 'Open Platinum Safety',
      meta: 'Art direction, design and development. Started in 2025, built from Tokyo in 2026',
      lead: 'A safety training and certification platform for luxury ground transportation, made with the National Safety Council and PAX Training.',
      facts: [
        { value: 'Live', label: 'at platinumsafety.org' },
        { value: 'Design', label: 'identity and layout' },
        { value: 'Code', label: 'site and web app' },
      ],
      sections: [
        { title: 'The look', body: 'The member badge is a metallic shield with blue stars. Its materials set the tone for the whole platform: precise and quietly premium.' },
        { title: 'The build', body: 'A marketing site in Framer and a web app for members on Vercel. I owned the art direction, the layout and the code.' },
        { title: 'The trust', body: 'Operators use it to show that their chauffeurs are certified, and insurers need to believe it. The design had to look credible from the first second.' },
      ],
      tools: 'Framer, Vercel, HTML, CSS and JavaScript',
      live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
    },
  },
  {
    id: 'art-code',
    name: 'Art & code',
    title: ['ART &', 'CODE'],
    tag: 'Sacramento, now',
    line: 'Lately I’ve been experimenting with joining both sides of my work: the artist who designs it and the developer who builds it. Touch the river to raise the bridge.',
    map: 'sacramento',
    at: [38.5805, -121.5083], // the Tower Bridge
    label: { text: 'Sierra Nevada', at: [38.857, -119.9], high: true },
  },
  { id: 'likes', name: 'Likes', title: ['WHAT I LIKE'], line: '', map: 'oahu' },
  {
    id: 'contact',
    name: 'Hello',
    title: ['SAY', 'HELLO'],
    line: 'I’m in Sacramento now, and I’d like to hear what you’re making.',
    map: 'oahu',
  },
];
export const indexOf = (id: string) => stops.findIndex((s) => s.id === id);
export const mapOf = (id: StopId) => stops[indexOf(id)].map;
