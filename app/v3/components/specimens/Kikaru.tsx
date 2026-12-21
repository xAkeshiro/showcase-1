'use client';

import { useState } from 'react';

const LANGS = [
  { code: 'en', name: 'English', title: 'Portfolio', find: 'Discover artists', follow: 'Follow' },
  { code: 'ja', name: '日本語', title: 'ポートフォリオ', find: 'アーティストを探す', follow: 'フォロー' },
  { code: 'ko', name: '한국어', title: '포트폴리오', find: '아티스트 찾기', follow: '팔로우' },
] as const;

/** The Kikaru interface in its three shipped languages, switching one by one. */
export function Kikaru({ active }: { active: boolean }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const l = LANGS[i];
  return (
    <div className="v3-sp-kikaru">
      <div className="v3-phone" lang={l.code}>
        <div className="v3-phone-top">
          <b key={`t${i}`}>{l.title}</b>
          <span key={`f${i}`}>{l.follow}</span>
        </div>
        <div className="v3-phone-find" key={`s${i}`}>
          {l.find}
        </div>
        <div className="v3-phone-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-n={n} />
          ))}
        </div>
      </div>
      <div className="v3-langs" role="group" aria-label="Interface language">
        {LANGS.map((x, n) => (
          <button
            key={x.code}
            type="button"
            lang={x.code}
            aria-pressed={n === i}
            onClick={() => {
              setI(n);
              setAuto(false);
            }}
          >
            {x.name}
            {n === i && auto && active && <s onAnimationEnd={() => setI((n + 1) % LANGS.length)} />}
          </button>
        ))}
      </div>
    </div>
  );
}
