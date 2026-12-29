/**
 * Every word on /v5. The facts are the ones on /v4: roles and dates from
 * Eden's résumé; the early years, the CyberPatriot rankings and Kikaru's user
 * count from Eden.
 */
import { course, maps, type MapId } from '../../v4/lib/geo';

export const site = {
  title: 'Eden Redona',
  intro: 'Eden Redona is a designer, 3D artist and developer from Oahu. The work, by the place it was made.',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

export type FigId = 'oahu' | 'craft' | 'koko' | 'diamond' | 'seattle' | 'tokyo' | 'sacramento';

/** a heading is two lines: ink, then blue italic */
export type Heading = [plain: string, italic: string];

export interface Note { title: string; body: string }
export interface Place {
  id: string;
  nav: string;
  fig: FigId;
  /** top corners of the figure */
  label: [string, string];
  heading: Heading;
  when: string;
  body: string;
  notes?: Note[];
  live?: { label: string; href: string };
}

export const hero = {
  heading: ['Part artist,', 'part developer.'] as Heading,
  body: 'I’m Eden Redona, a designer, 3D artist and developer from Oahu, Hawaii. This is my work, by the place I made it.',
  label: ['Fig. 1', 'Oahu, Hawaii'] as [string, string],
  hint: 'Drag to turn. Touch the water.',
};

export const craft = {
  id: 'oahu',
  nav: 'Oahu',
  label: ['Fig. 2', 'One star, made three ways'] as [string, string],
  heading: ['Oahu,', 'where it started.'] as Heading,
  body: 'Graphic design, interface design and 3D modelling. I’ve been building these skills since I was young, one on top of the other.',
  stages: ['Graphic design', 'Interface design', '3D modelling'],
};

export const cyber: Place = {
  id: 'cyberpatriot',
  nav: 'CyberPatriot',
  fig: 'koko',
  label: ['Fig. 3', 'Koko Crater, Oahu'],
  heading: ['High school,', 'ranked nationally.'],
  when: 'Kaiser High School, Honolulu',
  body: 'Early in high school I competed in CyberPatriot, the Air Force’s youth cyber security program, and earned 1st and 2nd place national rankings.',
};

export const kikaru: Place = {
  id: 'kikaru',
  nav: 'Kikaru',
  fig: 'diamond',
  label: ['Fig. 4', 'Diamond Head, Oahu'],
  heading: ['Honolulu,', 'ten thousand users.'],
  when: 'Kikaru, 2021–2022',
  body: 'An app for artists to show their work. I designed it, led the build in React Native, and grew its community to over 10,000 users.',
  notes: [
    { title: 'The interface', body: 'Clean artwork grids and profile pages that keep the attention on the work.' },
    { title: 'The logo', body: 'A K cut into three pieces at 45 degrees. I drew it, then animated it.' },
    { title: 'The community', body: 'Built around the app, and with artists in Korea and Japan who helped bring it into their languages.' },
  ],
};

export const seattle: Place = {
  id: 'seattle',
  nav: 'Seattle',
  fig: 'seattle',
  label: ['Fig. 5', 'Space Needle, Mount Rainier'],
  heading: ['Seattle,', 'four brands at once.'],
  when: 'RAS International, 2023–2025',
  body: 'I moved here to work, and designed what the members of four trade associations saw, from the sign at the door to the newsletter afterwards.',
  notes: [
    { title: 'Events', body: 'Signage, programs and sponsor placements for galas, summits and tradeshows.' },
    { title: 'Presentations', body: 'Slide decks and meeting materials for the boards of all four associations.' },
    { title: 'Web and email', body: 'Association websites, member portals and newsletter visuals.' },
  ],
};

export const tokyo: Place = {
  id: 'tokyo',
  nav: 'Tokyo',
  fig: 'tokyo',
  label: ['Fig. 6', 'Tokyo Tower, Mount Fuji'],
  heading: ['Tokyo,', 'built from here.'],
  when: 'Platinum Safety, 2026',
  body: 'I worked from Tokyo for the first half of 2026, building Platinum Safety, a training and certification platform made with the National Safety Council and PAX Training.',
  notes: [
    { title: 'The look', body: 'A metallic member badge with blue stars, and a platform that looks as precise as it does.' },
    { title: 'The build', body: 'A marketing site in Framer and a web app for members on Vercel.' },
    { title: 'My part', body: 'Art direction, layout and code.' },
  ],
  live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
};

export const screens = ['Plus', 'Dot', 'Line', 'Square'] as const;
export const sacramento = {
  id: 'sacramento',
  nav: 'Sacramento',
  label: ['Fig. 7', 'Tower Bridge, Sierra Nevada'] as [string, string],
  heading: ['Sacramento,', 'art meets code.'] as Heading,
  when: 'Where I am now',
  body: 'Lately I’ve been experimenting with joining both sides of my work: the artist who designs it and the developer who builds it. The drawings on this page are both. Pick what they’re printed with.',
  hint: 'Touch the river to raise the bridge.',
};

export const kit = {
  id: 'likes',
  nav: 'Likes',
  heading: ['The kit,', 'what I like to draw.'] as Heading,
  body: 'My taste comes from the graphic design in Arknights, Endfield and Girls’ Frontline: futuristic, and a little apocalyptic. These are my own takes on it.',
};

export const hello = {
  id: 'hello',
  nav: 'Say hello',
  heading: ['Say hello.', 'What are you making?'] as Heading,
  body: 'I’m in Sacramento now, and I’d like to hear about it.',
};

export const nav = [craft, kikaru, seattle, tokyo, sacramento].map((s) => ({ id: s.id, label: s.nav }));

const leg = (from: MapId, to: MapId, a: string, b: string) => ({ from: a, to: b, km: Math.round(course(maps[from].home, maps[to].home).km) });
export const legs = {
  seattle: leg('oahu', 'seattle', 'Honolulu', 'Seattle'),
  tokyo: leg('seattle', 'tokyo', 'Seattle', 'Tokyo'),
  sacramento: leg('tokyo', 'sacramento', 'Tokyo', 'Sacramento'),
};
