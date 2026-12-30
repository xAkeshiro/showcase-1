/**
 * The words on /v7: v5's places, and what v6's marks make of the work done in
 * them. The facts are from Eden's résumé and from Eden: the early years, the
 * CyberPatriot rankings and Kikaru's user count.
 */
import type { FormId } from '../world/forms';
import type { Ground } from './cut';

export const site = {
  title: 'Eden Redona',
  intro: 'Eden Redona is a designer, 3D artist and developer from Oahu. The work, by the place it was made, drawn with ten thousand marks.',
  email: 'xakeshiro@gmail.com',
  linkedin: 'https://linkedin.com/in/eden-redona-879951279',
  resume: 'https://kurosei.studio/Eden-Redona-Resume.pdf',
} as const;

/** one thing the marks draw, and what is said about it */
export interface Step { form: FormId; title?: string; body?: string }
export interface Scene {
  id: string;
  nav?: string;
  ground: Ground;
  heading: [plain: string, italic: string];
  when?: string;
  body: string;
  steps: Step[];
  live?: { label: string; href: string };
}

export const scenes: Scene[] = [
  {
    id: 'top', ground: 'paper',
    heading: ['Part artist,', 'part developer.'],
    body: 'I’m Eden Redona, a designer, 3D artist and developer from Oahu, Hawaii. This is my work, by the place I made it, all drawn with the same ten thousand marks.',
    steps: [{ form: 'island' }],
  },
  {
    id: 'oahu', nav: 'Oahu', ground: 'paper',
    heading: ['Oahu,', 'where it started.'],
    body: 'I’ve been building these skills since I was young, one on top of the other.',
    steps: [{ form: 'drawn', title: 'Graphic design' }, { form: 'window', title: 'Interface design' }, { form: 'star', title: '3D modelling' }],
  },
  {
    id: 'cyberpatriot', nav: 'CyberPatriot', ground: 'black',
    heading: ['High school,', 'ranked nationally.'],
    when: 'Kaiser High School, Honolulu',
    body: 'Early in high school I competed in CyberPatriot, the Air Force’s youth cyber security program.',
    steps: [{ form: 'first', title: '1st place', body: 'National ranking' }, { form: 'second', title: '2nd place', body: 'National ranking' }],
  },
  {
    id: 'kikaru', nav: 'Kikaru', ground: 'blue',
    heading: ['Honolulu,', 'ten thousand users.'],
    when: 'Kikaru, 2021–2022',
    body: 'An app for artists to show their work. I designed it, led the build in React Native, and grew its community to over 10,000 users.',
    steps: [
      { form: 'k', title: 'The logo', body: 'A K cut into three pieces at 45 degrees. I drew it, then animated it.' },
      { form: 'app', title: 'The interface', body: 'Clean artwork grids and profile pages that keep the attention on the work.' },
      { form: 'crowd', title: 'The community', body: 'Built around the app, with artists in Korea and Japan who helped translate it. Each mark here is one of the first 10,000 people.' },
    ],
  },
  {
    id: 'seattle', nav: 'Seattle', ground: 'paper',
    heading: ['Seattle,', 'four brands at once.'],
    when: 'RAS International, 2023–2025',
    body: 'I moved here to work, and designed what the members of four trade associations saw, from the sign at the door to the newsletter afterwards.',
    steps: [
      { form: 'needle', title: 'Space Needle', body: 'With Mount Rainier behind it.' },
      { form: 'pass', title: 'Events', body: 'Signage, programs and sponsor placements for galas, summits and tradeshows.' },
      { form: 'slide', title: 'Presentations', body: 'Slide decks and meeting materials for the boards of all four associations.' },
      { form: 'mail', title: 'Web and email', body: 'Association websites, member portals and newsletter visuals.' },
    ],
  },
  {
    id: 'tokyo', nav: 'Tokyo', ground: 'black',
    heading: ['Tokyo,', 'built from here.'],
    when: 'Platinum Safety, 2026',
    body: 'I worked from Tokyo for the first half of 2026, building Platinum Safety, a training and certification platform made with the National Safety Council and PAX Training.',
    steps: [
      { form: 'tower', title: 'Tokyo Tower', body: 'With Mount Fuji behind it.' },
      { form: 'badge', title: 'The look', body: 'A metallic member badge with blue stars, and a platform that looks as precise as it does.' },
      { form: 'site', title: 'The build', body: 'A marketing site in Framer and a web app for members on Vercel.' },
      { form: 'layers', title: 'My part', body: 'Art direction, layout and code.' },
    ],
    live: { label: 'platinumsafety.org', href: 'https://platinumsafety.org' },
  },
  {
    id: 'california', nav: 'California', ground: 'paper',
    heading: ['California,', 'art meets code.'],
    when: 'Where I am now',
    body: 'Lately I’ve been experimenting with joining both sides of my work: the artist who designs it and the developer who builds it. Pick what this page is drawn with.',
    steps: [{ form: 'bridge', title: 'Tower Bridge', body: 'With the Sierra Nevada behind it.' }, { form: 'meet', title: 'Both halves', body: 'One side is drawn, the other is built.' }],
  },
  {
    id: 'likes', nav: 'Likes', ground: 'black',
    heading: ['The kit,', 'what I like to draw.'],
    body: 'My taste comes from the graphic design in Arknights, Endfield and Girls’ Frontline: futuristic, and a little apocalyptic. These are my own takes on it.',
    steps: [{ form: 'arrows', title: 'Cut arrows' }, { form: 'orbit', title: 'Orbit' }, { form: 'blocks', title: 'Blocks' }, { form: 'torus', title: 'Torus' }],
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
export const firstOf = (id: string) => steps.findIndex((s) => scenes[s.scene].id === id);
/** screen heights of scroll from one thing to the next */
export const STEP = 0.95;
