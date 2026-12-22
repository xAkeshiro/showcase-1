'use client';

import { useColorway } from '../lib/colorway';
import { places } from '../lib/content';
import { ClothStage } from './ClothStage';
import { Swatches } from './Swatches';

export function Hero() {
  const cw = useColorway();
  const flower = places.find((p) => p.id === cw)!.flower.motif;
  return (
    <div id="print-top">
      <ClothStage
        className="v4-hero"
        label={
          <>
            <div className="v4-label-top">
              <p data-ink="a">Developer and designer</p>
              <svg className="v4-label-flower" viewBox="0 0 280 280" aria-hidden="true" data-figure={flower}>
                <use href={`/v4/motifs.svg#${flower}`} />
              </svg>
            </div>
            <h1>
              <span data-ink="n">Eden</span> <span data-ink="n">Redona</span>
            </h1>
            <p data-ink="a">Made in Honolulu, Hawaii</p>
          </>
        }
      >
        <aside className="v4-tag" aria-label="About this print">
          <i className="v4-string" aria-hidden="true" />
          <div className="v4-tag-body">
            <p>Where I grew up, a printed shirt is what you wear to work. This one is printed with mine.</p>
            <Swatches />
            <a className="v4-cta" href="#work">
              See the work
            </a>
          </div>
        </aside>
      </ClothStage>
    </div>
  );
}
