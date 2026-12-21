/**
 * Every word on /v3 lives here. Facts come from Eden's résumé and the live
 * site at kurosei.studio. Nothing in this file is invented.
 */

export const site = {
  name: 'Eden Redona',
  role: 'Developer and designer',
  intro:
    'Developer and designer, originally from Honolulu, Hawaii. I design the work, build it, and make it move.',
  location: 'Sacramento, CA',
  timeZone: 'America/Los_Angeles',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

export const nav = [
  { id: 'work', label: 'Work', ja: '作品' },
  { id: 'route', label: 'Route', ja: '航路' },
  { id: 'record', label: 'Record', ja: '記録' },
  { id: 'contact', label: 'Contact', ja: '連絡' },
] as const;

export type Slug = 'platinum-safety' | 'kikaru' | 'asterism' | 'wavelet';

export interface Project {
  slug: Slug;
  title: string;
  kind: string;
  years: string;
  tag: string;
  summary: string;
  /** what the live specimen does, shown under it */
  hint: string;
  lead: string;
  role: string[];
  stack: string[];
  sections: { title: string; body: string }[];
  facts: { value: string; label: string }[];
  live?: { label: string; href: string };
}

export const projects: Project[] = [
  {
    slug: 'platinum-safety',
    title: 'Platinum Safety',
    kind: 'Design and build',
    years: '2025–2026',
    tag: 'Live platform',
    summary:
      'Safety training and certification platform built with the National Safety Council and PAX Training: marketing site in Framer, web app on Vercel, art direction end to end.',
    hint: 'Move across the badge to light it',
    lead: 'A safety training and certification platform for the luxury ground-transportation industry, built in partnership with the National Safety Council and PAX Training.',
    role: ['Art direction', 'Web design', 'Development', 'Partner coordination'],
    stack: ['Framer', 'Vercel', 'HTML / CSS / JS'],
    sections: [
      {
        title: 'The brief',
        body: 'Operators needed a way to prove their chauffeurs are safety-certified, and insurers needed to trust it. The program pairs the National Safety Council’s defensive-driving curriculum with PAX Training’s chauffeur coursework, so the platform had to carry an insurance-grade signal of credibility from the first pixel.',
      },
      {
        title: 'The build',
        body: 'I designed and built the marketing site in Framer and the member web application on Vercel, owning art direction, layout, and visual identity end to end. The platinum member badge, metallic shield and blue stars, set the material language for the whole platform: precise, credentialed, quietly premium.',
      },
      {
        title: 'The coordination',
        body: 'Both partners have strict brand and content standards. I worked from their briefs and delivered independently, aligning course descriptions, certification requirements, and co-branding without a design team behind me.',
      },
    ],
    facts: [
      { value: 'Live', label: 'at platinumsafety.org' },
      { value: '2', label: 'national training partners' },
      { value: 'End to end', label: 'art direction and build' },
    ],
    live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
  },
  {
    slug: 'kikaru',
    title: 'Kikaru',
    kind: 'Product design and development',
    years: '2021–2022',
    tag: 'React Native',
    summary:
      'An artist portfolio platform. UI and promotional visuals, a two-person team led from concept to working product, localized with artists in Korea and Japan.',
    hint: 'Interface study. Choose a language',
    lead: 'An artist portfolio platform built in React Native, designed, developed, and shipped by a two-person team I led from first concept to working product.',
    role: ['Product design', 'UI design', 'Development', 'Project lead', 'Localization'],
    stack: ['React Native', 'Illustrator', 'Prototyping'],
    sections: [
      {
        title: 'The product',
        body: 'A portfolio app made for artists, not algorithms: clean artwork grids, profile pages that put the work first, and promotional visuals I designed to match. I owned the interface design and built it alongside one other developer.',
      },
      {
        title: 'The team',
        body: 'Two people, one working product. I led the project end to end: scoping features, designing screens, writing code, and keeping the schedule honest. It’s the same operations discipline I bring to client work, applied to shipping software.',
      },
      {
        title: 'The localization',
        body: 'We localized the platform directly with artists in Korea and Japan, not through an agency. That meant obsessive editorial detail across three writing systems, checked line by line with native speakers.',
      },
    ],
    facts: [
      { value: '2', label: 'person team, led' },
      { value: '3', label: 'languages shipped' },
      { value: '7 months', label: 'concept to product' },
    ],
  },
  {
    slug: 'asterism',
    title: 'Asterism',
    kind: 'Brand, motion and community',
    years: '2021–2023',
    tag: '1M+ views',
    summary:
      'A star system for a 67,000-artist community: one glyph scaled from app icon to animated sticker, with 3D motion loops whose loudest cut crossed a million views.',
    hint: 'Stars link where you point. Click to scatter',
    lead: 'As·ter·ism: a small, recognizable pattern of stars. The star system I built for an international artist community, where every member is a star and the community is the constellation.',
    role: ['Brand design', '3D motion graphics', 'Content production', 'Community growth'],
    stack: ['Illustrator', 'After Effects', 'Blender', 'Short-form video', 'SEO'],
    sections: [
      {
        title: 'The mark',
        body: 'One glyph, many weights: a four-point star drawn as a family. Filled stars for active artists, outlined stars for seats still open. The system scales from an app icon to event banners to animated stickers without ever needing a second idea.',
      },
      {
        title: 'The motion',
        body: 'Logos and text effects in Illustrator, animated sequences in After Effects and Blender: stars that spin up, gather, and burst apart. Cut into short-form video, the system did its loudest work: one TikTok explaining the platform crossed 1,000,000 views.',
      },
      {
        title: 'The constellation',
        body: 'The community grew to 67,000+ signups and a 20,000-member Discord on the back of consistent content and SEO. Each star above is an artist, with lines forming wherever attention lands.',
      },
    ],
    facts: [
      { value: '1M+', label: 'views on one video' },
      { value: '67K', label: 'community signups' },
      { value: '20K', label: 'Discord members' },
    ],
  },
  {
    slug: 'wavelet',
    title: 'Wavelet',
    kind: 'Interactive motion study',
    years: '2026',
    tag: 'Browser experiment',
    summary:
      'A spring-field study named for the ripple it makes: the kinetic sensibility from my After Effects and Blender work, rebuilt in living code.',
    hint: 'Click anywhere to send a ripple',
    lead: 'A 13 by 8 field of points that bends around your cursor and carries a ripple when you tap it. The kind of kinetic detail I usually build in After Effects or Blender, rebuilt as living code.',
    role: ['Concept', 'Motion design', 'Creative coding'],
    stack: ['GSAP', 'SVG', 'TypeScript'],
    sections: [
      {
        title: 'The idea',
        body: 'Motion tools render; browsers respond. A ripple in After Effects plays the same way every time; a ripple in the browser starts where you touch it. The field doesn’t perform for you, it reacts to you.',
      },
      {
        title: 'The physics',
        body: 'Each point eases toward an offset that grows as the cursor nears, fading linearly to nothing at a 160-unit reach, so the field swells smoothly rather than snapping. A click seeds a wave that travels outward at roughly one unit per millisecond.',
      },
      {
        title: 'The craft rules',
        body: 'Everything animates on GPU-only properties, nothing that triggers layout. Tweens are pre-built and reused instead of allocated per frame, so a sweep across 104 points costs almost nothing. For visitors with reduced motion enabled, the field simply holds still.',
      },
    ],
    facts: [
      { value: '104', label: 'points in the field' },
      { value: '160', label: 'unit cursor reach' },
      { value: '0', label: 'layout properties animated' },
    ],
  },
];

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);

export const desk = {
  body: [
    'RAS International is an association-management company: one small team running the operations, events, and communications of four state trade associations in luxury ground transportation.',
    'From 2023 to 2026 I was that team’s creative desk: the design, campaigns, and automation that kept four distinct brands consistent and every deadline met.',
  ],
  brands: [
    { code: 'GCLA', state: 'California', name: 'Greater California Livery Association' },
    { code: 'FLA', state: 'Florida', name: 'Florida Limousine Association' },
    { code: 'GLTA', state: 'Georgia', name: 'Georgia Luxury Transportation Association' },
    { code: 'NLTA', state: 'Nevada', name: 'Nevada Luxury Transportation Association' },
  ],
  output: [
    'Event signage',
    'Programs',
    'Sponsor placements',
    'Board decks',
    'Newsletters and SMS',
    'Member portals',
    'Ticketing workflows',
  ],
};

export const experience = [
  { years: '2025–2026', role: 'Lead Developer, Platinum Safety', org: 'RAS International' },
  { years: '2023–2026', role: 'Executive Assistant and Operations', org: 'RAS International' },
  { years: '2021–2023', role: 'Digital Marketing and Community', org: 'Asterism' },
  { years: '2021–2022', role: 'Developer and Project Lead', org: 'Kikaru' },
];

export const skills = [
  {
    title: 'Design',
    items: ['Art direction', 'Event and print collateral', 'Presentation decks', 'Brand systems', 'Editorial proofing'],
  },
  {
    title: 'Web and production',
    items: ['HTML / CSS / JavaScript', 'Framer, Squarespace, Vercel', 'React Native', 'Mailchimp campaigns', 'Supabase / SQL'],
  },
  {
    title: 'Motion and content',
    items: ['After Effects', 'Blender 3D', 'Short-form video', 'Photography', 'Zapier and Make automation'],
  },
];

export const honors = [
  { title: '2nd place, National CyberPatriot', note: 'U.S. Air Force youth cyber-defense, representing Hawaii' },
  { title: 'Academic Excellence Medal', note: 'Military Order of Foreign Wars, Hawaii Commandery' },
  { title: 'AI Fluency for Small Businesses', note: 'Anthropic, June 2026' },
  { title: 'AI Fluency for Nonprofits', note: 'Anthropic, June 2026' },
  { title: 'IB Diploma', note: 'Henry J. Kaiser High School, Honolulu, 2023' },
];
