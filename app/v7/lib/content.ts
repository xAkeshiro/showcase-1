/**
 * The words on /v7, by the place the work was made, the way /v5 tells them.
 * The facts are from Eden's résumé and from Eden: the early years, the
 * CyberPatriot rankings, Kikaru's user count and the studies in Tokyo.
 */
import type { FormId } from '../world/forms';
import type { Ground } from './cut';

export const site = {
  title: 'Eden Redona',
  intro: 'Eden Redona is a designer, 3D artist and developer from Oahu. The work, by the place it was made.',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

/** one stop of the scroll: what is drawn, and what is read beside it */
export interface Step { form: FormId; title?: string; body?: string }
export interface Scene {
  id: string;
  nav?: string;
  ground: Ground;
  heading?: [plain: string, italic: string];
  when?: string;
  body?: string;
  steps: Step[];
  /** the place one is looking at: where it is, and what one sees */
  place?: [where: string, sight: string];
  /** the way from one place to the next */
  leg?: { from: string; to: string; when: string; km: number };
  live?: { label: string; href: string };
}

export const scenes: Scene[] = [
  {
    id: 'top', ground: 'paper',
    heading: ['Part artist,', 'part developer.'],
    body: 'I’m Eden Redona, a designer, 3D artist and developer from Oahu, Hawaii. This is my work, by the place I made it.',
    steps: [{ form: 'island' }],
  },
  {
    id: 'oahu', nav: 'Oahu', ground: 'paper', place: ['Oahu, Hawaii', 'Honolulu and the Koʻolau Range'],
    heading: ['Oahu,', 'where it started.'],
    body: 'Graphic design, interface design and 3D modelling. I’ve been building these skills since I was young, one on top of the other.',
    steps: [{ form: 'home' }],
  },
  {
    id: 'cyberpatriot', nav: 'CyberPatriot', ground: 'paper', place: ['Oahu, Hawaii', 'Koko Crater'],
    heading: ['High school,', 'ranked nationally.'],
    when: 'Kaiser High School, Honolulu',
    body: 'Early in high school I competed in CyberPatriot, the Air Force’s youth cyber security program, and earned 1st and 2nd place national rankings.',
    steps: [{ form: 'koko' }],
  },
  {
    id: 'kikaru', nav: 'Kikaru', ground: 'paper', place: ['Honolulu, Hawaii', 'Diamond Head'],
    heading: ['Honolulu,', 'ten thousand users.'],
    when: 'Kikaru, 2021–2022',
    body: 'An app for artists to show their work. I designed it, led the build in React Native, and grew its community to over 10,000 users.',
    steps: [
      { form: 'diamond', title: 'The logo', body: 'A K cut into three pieces at 45 degrees. I drew it, then animated it.' },
      { form: 'diamond', title: 'The interface', body: 'Clean artwork grids and profile pages that keep the attention on the work.' },
      { form: 'diamond', title: 'The community', body: 'Built around the app, with artists in Korea and Japan who helped bring it into their languages.' },
    ],
  },
  { id: 'to-seattle', ground: 'blue', leg: { from: 'Honolulu', to: 'Seattle', when: '2023', km: 4312 }, steps: [{ form: 'route' }] },
  {
    id: 'seattle', nav: 'Seattle', ground: 'paper', place: ['Seattle, Washington', 'Space Needle and Mount Rainier'],
    heading: ['Seattle,', 'four brands at once.'],
    when: 'RAS International, 2023–2025',
    body: 'I moved here to work, and designed what the members of four trade associations saw, from the sign at the door to the newsletter afterwards.',
    steps: [
      { form: 'needle', title: 'Events', body: 'Signage, programs and sponsor placements for galas, summits and tradeshows.' },
      { form: 'needle', title: 'Presentations', body: 'Slide decks and meeting materials for the boards of all four associations.' },
      { form: 'needle', title: 'Web and email', body: 'Association websites, member portals and newsletter visuals.' },
    ],
  },
  { id: 'to-tokyo', ground: 'blue', leg: { from: 'Seattle', to: 'Tokyo', when: '2026', km: 7696 }, steps: [{ form: 'route' }] },
  {
    id: 'tokyo', nav: 'Tokyo', ground: 'black', place: ['Tokyo, Japan', 'Tokyo Tower and Mount Fuji'],
    heading: ['Tokyo,', 'built from here.'],
    when: 'Platinum Safety, 2026',
    body: 'I worked from Tokyo for the first half of 2026, building Platinum Safety, a training and certification platform made with the National Safety Council and PAX Training.',
    steps: [
      { form: 'tower', title: 'The look', body: 'A metallic member badge with blue stars, and a platform that looks as precise as it does.' },
      { form: 'tower', title: 'The build', body: 'Art direction, layout and code: a site in Framer and a members’ web app on Vercel.' },
      { form: 'tower', title: 'What I studied', body: 'International business, and the fundamental theories and implementations of data science.' },
    ],
    live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
  },
  { id: 'to-california', ground: 'blue', leg: { from: 'Tokyo', to: 'California', when: 'now', km: 8289 }, steps: [{ form: 'route' }] },
  {
    id: 'california', nav: 'California', ground: 'paper',
    heading: ['California,', 'art meets code.'],
    when: 'Where I am now',
    body: 'Lately I’ve been experimenting with joining both sides of my work: the artist who designs it and the developer who builds it. Pick what this page is drawn with.',
    steps: [{ form: 'bridge', title: 'Tower Bridge', body: 'With the Sierra Nevada behind it.' }, { form: 'meet', title: 'Both halves', body: 'One side is drawn, the other is built.' }],
  },
  {
    id: 'likes', nav: 'Likes', ground: 'paper',
    heading: ['The kit,', 'what I like to draw.'],
    body: 'My taste comes from the graphic design in Arknights, Endfield and Girls’ Frontline: futuristic, and a little apocalyptic. These are my own takes on it.',
    steps: [{ form: 'field' }],
  },
  {
    id: 'hello', ground: 'blue',
    heading: ['Say hello.', 'What are you making?'],
    body: 'I’m in California now, and I’d like to hear about it.',
    steps: [{ form: 'field' }],
  },
];
export const markNames = ['Plus', 'Dot', 'Line', 'Square'] as const;

/** every step in a row: one stop of the scroll each */
export const steps = scenes.flatMap((s, scene) => s.steps.map((x, at) => ({ ...x, scene, at })));
export const LAST = steps.length - 1;
export const firstOf = (id: string) => steps.findIndex((s) => scenes[s.scene].id === id);
/** where each step rests, in screen heights of scroll: reading on is short, a journey is long */
export const stops = steps.reduce<number[]>((a, s, i) => {
  if (!i) return [0];
  const far = scenes[s.scene].leg || scenes[steps[i - 1].scene].leg, same = s.scene === steps[i - 1].scene && s.form === steps[i - 1].form;
  return [...a, a[i - 1] + (same ? 0.6 : far ? 1.2 : 1)];
}, []);
export const length = stops[LAST];
/** a scroll position in screen heights, as steps: 2.5 is halfway between the third and the fourth */
export function toStep(p: number) {
  let i = 0;
  while (i < LAST - 1 && p >= stops[i + 1]) i++;
  return Math.min(Math.max(i + (p - stops[i]) / (stops[i + 1] - stops[i]), 0), LAST);
}
