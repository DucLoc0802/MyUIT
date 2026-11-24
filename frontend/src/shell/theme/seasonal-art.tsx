'use client';
import type { CSSProperties } from 'react';
import { useSeasonal } from './seasonal-provider';

/** Original vector ornaments; no external assets, text, focus targets or hitboxes. */
export function LogoHat() {
  return (
    <svg className="winter-logo-hat" viewBox="0 0 48 30" aria-hidden="true">
      <path d="M8 23C10 12 19 3 29 4L40 16 32 17 26 12 26 23Z" fill="#c9474c" />
      <path
        d="M8 22Q20 18 32 22L32 28Q19 25 7 28Z"
        fill="#f6fbff"
        stroke="#cfdfed"
      />
      <circle cx="40" cy="17" r="5" fill="#f6fbff" stroke="#cfdfed" />
    </svg>
  );
}

export function WinterMascot() {
  return (
    <svg className="winter-mascot" viewBox="0 0 100 112" aria-hidden="true">
      <ellipse cx="51" cy="105" rx="32" ry="4" fill="#bad6ed" opacity=".45" />
      <path
        d="M25 74 10 63M76 73 90 59M14 66 13 57M85 64 94 65"
        fill="none"
        stroke="#92715a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse
        cx="50"
        cy="78"
        rx="29"
        ry="28"
        fill="#f8fcff"
        stroke="#b7d4e9"
      />
      <path d="M31 91Q48 107 69 91Q63 105 49 105Q36 103 31 91" fill="#e1eff8" />
      <circle cx="49" cy="42" r="23" fill="#f8fcff" stroke="#b7d4e9" />
      <path d="M28 27Q33 7 52 7L71 27 58 24 49 17 44 29Z" fill="#c9474c" />
      <path
        d="M26 26Q48 21 69 27L68 34Q47 29 27 33Z"
        fill="#fff"
        stroke="#c8ddeb"
      />
      <circle cx="71" cy="26" r="5" fill="#fff" stroke="#c8ddeb" />
      <circle cx="41" cy="42" r="2" fill="#263e58" />
      <circle cx="57" cy="42" r="2" fill="#263e58" />
      <path d="m48 46 13 3-13 3Z" fill="#e99543" />
      <path
        d="M42 55Q49 59 55 55"
        stroke="#52708c"
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M29 61Q49 70 70 60L68 69Q49 77 29 69Z" fill="#2356b9" />
      <path d="m59 68 10-2 2 22-11 1Z" fill="#2356b9" />
      <path d="m61 84 9-1" stroke="#b3d4ff" strokeWidth="2" />
      <circle cx="49" cy="81" r="2" fill="#3973b9" />
      <circle cx="49" cy="92" r="2" fill="#3973b9" />
    </svg>
  );
}

const flakes = Array.from(
  { length: 24 },
  (_, index) =>
    ({
      '--snow-index': index,
      '--snow-duration': `${19 + (index % 5) * 3}s`,
      '--snow-delay': `${-index * 3.7}s`,
      '--snow-drift': `${index % 2 ? -24 : 30}px`,
      width: `${(index % 3) + 5}px`,
      height: `${(index % 3) + 5}px`,
    }) as CSSProperties,
);

export function SnowfallLayer() {
  const { falling } = useSeasonal();
  if (!falling) return null;
  return (
    <div className="winter-snowfall" aria-hidden="true">
      {flakes.map((style, index) => (
        <i key={index} style={style} />
      ))}
    </div>
  );
}

// Stable coordinates for the chrome and the two narrow rails of the active window.
const chromeFlakes = [8, 26, 43, 59, 76, 94].map(
  (left, index) =>
    ({
      left: `${left}%`,
      '--flake-size': `${index === 4 ? 8 : 4 + (index % 4)}px`,
      '--flake-drift': `${index % 2 ? -4 : 5}px`,
      animationDelay: `${-(index + 1) * 1.7}s`,
      animationDuration: `${7 + (index % 4)}s`,
    }) as CSSProperties,
);
const railFlakes = Array.from({ length: 16 }, (_, index) =>
  ({
    '--flake-size': `${index === 3 || index === 13 ? 9 : 4 + (index % 4)}px`,
    '--flake-drift': `${index % 2 ? -3 : 4}px`,
    '--flake-origin': `${(Math.floor(index / 2) * 13) % 100}%`,
    animationDelay: `${-(index + 1) * 1.61}s`,
    animationDuration: `${10 + (index % 5)}s`,
  }) as CSSProperties,
);

export function WinterChromeSnow({ rails = false }: { rails?: boolean } = {}) {
  const { active, falling } = useSeasonal();
  if (!active) return null;
  return (
    <span className={rails ? 'winter-chrome-snow winter-glass-rails' : 'winter-chrome-snow'} aria-hidden="true">
      {falling &&
        (rails ? railFlakes : chromeFlakes).map((style, index) => <i key={index} style={style} />)}
    </span>
  );
}
