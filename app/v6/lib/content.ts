/**
 * The words on /v6: v5's breakdown of the work, told from inside v4's places.
 * The facts are the same: dates and roles from Eden's résumé, the early years,
 * the CyberPatriot rankings and Kikaru's user count from Eden.
 */
import { course, maps, type MapId } from '../../v4/lib/geo';

export const site = {
  title: 'Eden Redona',
  intro: 'Eden Redona is a designer, 3D artist and developer from Oahu. One flight over the places the work was made.',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

export type Heading = [plain: string, italic: string];
/** a point in the world that is scanned as you pass; its words open beside it */
export interface Point { title: string; body?: string }
export interface Stop {
  id: string;
  nav: string;
  heading: Heading;
  when?: string;
  body: string;
  points?: Point[];
  live?: { label: string; href: string };
}

export const hero = {
  heading: ['Part artist,', 'part developer.'] as Heading,
  body: 'I’m Eden Redona, a designer, 3D artist and developer from Oahu, Hawaii. Scroll to fly through the places I’ve worked, and what I made in each.',
};
export const craft: Stop = {
  id: 'oahu', nav: 'Oahu',
  heading: ['Oahu,', 'where it started.'],
  body: 'Graphic design, interface design and 3D modelling. I’ve been building these skills since I was young, one on top of the other.',
  points: [{ title: 'Graphic design' }, { title: 'Interface design' }, { title: '3D modelling' }],
};
export const cyber: Stop = {
  id: 'cyberpatriot', nav: 'CyberPatriot',
  heading: ['High school,', 'ranked nationally.'],
  when: 'Kaiser High School, Honolulu',
  body: 'Early in high school I competed in CyberPatriot, the Air Force’s youth cyber security program, and earned 1st and 2nd place national rankings.',
};
export const kikaru: Stop = {
  id: 'kikaru', nav: 'Kikaru',
  heading: ['Honolulu,', 'ten thousand users.'],
  when: 'Kikaru, 2021–2022',
  body: 'An app for artists to show their work. I designed it, led the build in React Native, and grew its community to over 10,000 users.',
  points: [
    { title: 'The logo', body: 'A K cut into three pieces at 45 degrees. I drew it, then animated it.' },
    { title: 'The interface', body: 'Clean artwork grids and profile pages that keep the attention on the work.' },
    { title: 'The community', body: 'Built around the app, with artists in Korea and Japan who helped bring it into their languages.' },
  ],
};
export const seattle: Stop = {
  id: 'seattle', nav: 'Seattle',
  heading: ['Seattle,', 'four brands at once.'],
  when: 'RAS International, 2023–2025',
  body: 'I moved here to work, and designed what the members of four trade associations saw, from the sign at the door to the newsletter afterwards.',
  points: [
    { title: 'Events', body: 'Signage, programs and sponsor placements for galas, summits and tradeshows.' },
    { title: 'Presentations', body: 'Slide decks and meeting materials for the boards of all four associations.' },
    { title: 'Web and email', body: 'Association websites, member portals and newsletter visuals.' },
  ],
};
export const tokyo: Stop = {
  id: 'tokyo', nav: 'Tokyo',
  heading: ['Tokyo,', 'built from here.'],
  when: 'Platinum Safety, 2026',
  body: 'I worked from Tokyo for the first half of 2026, building Platinum Safety, a training and certification platform made with the National Safety Council and PAX Training.',
  points: [
    { title: 'The look', body: 'A metallic member badge with blue stars, and a platform that looks as precise as it does.' },
    { title: 'The build', body: 'A marketing site in Framer and a web app for members on Vercel.' },
    { title: 'My part', body: 'Art direction, layout and code.' },
  ],
  live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
};
export const california: Stop = {
  id: 'california', nav: 'California',
  heading: ['California,', 'art meets code.'],
  when: 'Where I am now',
  body: 'Lately I’ve been experimenting with joining both sides of my work: the artist who designs it and the developer who builds it. This flight is both. Pick what it’s printed with, or touch the river.',
};
export const screens = ['Plus', 'Dot', 'Line', 'Square'] as const;
export const kit = {
  id: 'likes', nav: 'Likes',
  heading: ['The kit,', 'what I like to draw.'] as Heading,
  body: 'My taste comes from the graphic design in Arknights, Endfield and Girls’ Frontline: futuristic, and a little apocalyptic. These are my own takes on it.',
};
export const hello = {
  id: 'hello', nav: 'Hello',
  heading: ['Say hello.', 'What are you making?'] as Heading,
  body: 'I’m in California now, and I’d like to hear about it.',
};

const leg = (from: MapId, to: MapId, a: string, b: string) => ({ from: a, to: b, km: Math.round(course(maps[from].home, maps[to].home).km) });
export const legs = {
  seattle: leg('oahu', 'seattle', 'Honolulu', 'Seattle'),
  tokyo: leg('seattle', 'tokyo', 'Seattle', 'Tokyo'),
  california: leg('tokyo', 'sacramento', 'Tokyo', 'California'),
};
