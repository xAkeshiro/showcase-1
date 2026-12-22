/**
 * Words for /v4. Projects, dates and roles are shared with /v3, so there is
 * one place to correct a fact. This file adds the map: where each stop is.
 */
import { stops as homes } from '../../v3/lib/journey';
import { getProject, projects, site, type Slug } from '../../v3/lib/content';

export { getProject, projects, site, type Slug };

export type StopId = 'island' | 'roots' | Slug | 'places' | 'taste' | 'contact';

export interface Stop {
  id: StopId;
  /** short name, used in the navigation and beside the arrow */
  name: string;
  /** big title, one entry per line */
  title: string[];
  line: string;
  /** the real place under the mark */
  peak?: string;
  at?: [lat: number, lon: number];
}

export const stops: Stop[] = [
  {
    id: 'island',
    name: 'Island',
    title: ['EDEN', 'REDONA'],
    line: 'I design things, build them, and make them move. This is Oahu, where I’m from.',
  },
  {
    id: 'roots',
    name: 'Roots',
    title: ['HOME', 'GROUND'],
    line: 'Born and raised on Oahu. My high school sits just below this crater, and it’s where I started making things.',
    peak: 'Koko Crater',
    at: [21.2829, -157.6865],
  },
  {
    id: 'kikaru',
    name: 'Kikaru',
    title: ['KIKARU'],
    line: 'A portfolio app for artists. I led the team of two that shipped it, and we localized it with artists in Korea and Japan.',
    peak: 'Diamond Head',
    at: [21.2597, -157.8118],
  },
  {
    id: 'platinum-safety',
    name: 'Platinum Safety',
    title: ['PLATINUM', 'SAFETY'],
    line: 'A training and certification platform made with the National Safety Council and PAX Training. I designed it and built it.',
    peak: 'Mount Kaʻala',
    at: [21.5069, -158.1428],
  },
  {
    id: 'asterism',
    name: 'Asterism',
    title: ['ASTERISM'],
    line: 'One star, drawn as a whole system for a community of 67,000 artists. A single video passed a million views.',
    peak: 'Kaʻena Point',
    at: [21.5746, -158.2797],
  },
  {
    id: 'wavelet',
    name: 'Wavelet',
    title: ['WAVELET'],
    line: 'A field of 104 points that carries a ripple from wherever you touch it. Try it on this one.',
    peak: 'Waimea Bay',
    at: [21.6425, -158.0675],
  },
  { id: 'places', name: 'Homes', title: ['HONOLULU'], line: '' },
  { id: 'taste', name: 'Likes', title: ['WHAT I LIKE'], line: '' },
  {
    id: 'contact',
    name: 'Hello',
    title: ['SAY', 'HELLO'],
    line: 'I’m in Sacramento now, and I’d like to hear what you’re making.',
  },
];
export const indexOf = (id: string) => stops.findIndex((s) => s.id === id);

/** the four places lived, as seen from the first one */
export const lived = homes.map((h) => ({ city: h.city, when: h.when, lat: h.lat, lon: h.lon, body: h.body }));
