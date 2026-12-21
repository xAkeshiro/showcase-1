'use client';

import type { Slug } from '../lib/content';
import { specimens } from './specimens';

export function CaseSpecimen({ slug }: { slug: Slug }) {
  const Specimen = specimens[slug];
  return <Specimen active />;
}
