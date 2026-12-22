/**
 * Words for /v4. The facts (projects, dates, roles, honors) are shared with
 * /v3 so there is one place to correct them; this file adds what the print
 * needs: what each figure stands for, and the flower of each place.
 */
import { stops, legs } from '../../v3/lib/journey';
import { projects, type Slug } from '../../v3/lib/content';

export { site, projects, getProject, desk, experience, skills, honors, type Slug, type Project } from '../../v3/lib/content';

export const PLACES = ['honolulu', 'seattle', 'tokyo', 'sacramento'] as const;
export type Place = (typeof PLACES)[number];

const FLOWER: Record<Place, { motif: string; name: string; note: string }> = {
  honolulu: { motif: 'ilima', name: 'ʻIlima', note: 'The flower of Oahu, where I was born and raised.' },
  seattle: { motif: 'dahlia', name: 'Dahlia', note: 'The flower of Seattle, where I moved in 2023.' },
  tokyo: { motif: 'cherry', name: 'Somei-yoshino cherry', note: 'The flower of Tokyo, where I lived and worked for the first half of 2026.' },
  sacramento: { motif: 'camellia', name: 'Camellia', note: 'The flower of Sacramento, where I live now.' },
};

export const places = PLACES.map((id, i) => ({
  id,
  city: stops[i].city,
  region: stops[i].region,
  when: stops[i].when,
  body: stops[i].body,
  from: i ? `, ${legs[i - 1].km.toLocaleString('en-US')} km from ${stops[i - 1].city}` : '',
  flower: FLOWER[id],
}));

export const nav = [
  { id: 'print', label: 'Print' },
  { id: 'work', label: 'Work' },
  { id: 'places', label: 'Places' },
  { id: 'desk', label: 'Desk' },
  { id: 'record', label: 'Record' },
  { id: 'contact', label: 'Contact' },
] as const;

const FIGURE: Record<Slug, { motif: string; name: string; note: string }> = {
  'platinum-safety': { motif: 'sedan', name: 'The sedan and shield', note: 'A certification platform for the people who drive other people. The shield is its member badge.' },
  kikaru: { motif: 'kikaru', name: 'The phone and pencil', note: 'An app for artists, drawn, built, and then translated line by line with artists in Korea and Japan.' },
  asterism: { motif: 'asterism', name: 'The constellation', note: 'One four-point star for every artist in the community. Filled for members, outlined for seats still open.' },
  wavelet: { motif: 'wavelet', name: 'The ripple', note: 'A field of points that carries a wave from wherever you touch it. So does the cloth at the top of this page.' },
};
export const figureOf = (slug: Slug) => FIGURE[slug];

/** every figure in the print, the cloth it is shown on, and where it leads */
export const key: { motif: string; cloth?: Place | Slug; name: string; means: string; note: string; href: string; go: string }[] = [
  ...places.map((p) => ({
    cloth: p.id,
    motif: p.flower.motif,
    name: p.flower.name,
    means: `${p.city}, ${p.when.replace('Until', 'until').replace('2026 to now', 'since 2026')}`,
    note: p.flower.note,
    href: '#places',
    go: 'See the places',
  })),
  ...projects.map((p) => ({
    cloth: p.slug,
    motif: FIGURE[p.slug].motif,
    name: FIGURE[p.slug].name,
    means: `${p.title}, ${p.years}`,
    note: FIGURE[p.slug].note,
    href: `/v4/work/${p.slug}`,
    go: `Open ${p.title}`,
  })),
  {
    motif: 'badge',
    name: 'The lanyard',
    means: 'RAS International, 2023–2026',
    note: 'Galas, summits, and tradeshows for four trade associations. The poppy, orange, peach, and sagebrush stand for their states.',
    href: '#desk',
    go: 'See the desk',
  },
];

export const patches = [
  { code: 'GCLA', motif: 'poppy' },
  { code: 'FLA', motif: 'orange' },
  { code: 'GLTA', motif: 'peach' },
  { code: 'NLTA', motif: 'sagebrush' },
];
