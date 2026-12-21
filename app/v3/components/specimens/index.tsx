import type { ComponentType } from 'react';
import type { Slug } from '../../lib/content';
import { Asterism } from './Asterism';
import { Kikaru } from './Kikaru';
import { Platinum } from './Platinum';
import { Wavelet } from './Wavelet';

export const specimens: Record<Slug, ComponentType<{ active: boolean }>> = {
  'platinum-safety': Platinum,
  kikaru: Kikaru,
  asterism: Asterism,
  wavelet: Wavelet,
};
