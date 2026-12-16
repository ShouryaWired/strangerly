// Two speech bubbles share a joke. Keep the illustration inline so the
// background, strokes and print pattern scale with the type on small screens.
export function HeroChat() {
  return (
    <svg className="characters" viewBox="0 0 560 456" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx="3" cy="3" r="1.45" stroke="none" fill="currentColor"/>
        </pattern>
        <path id="big" d="M59 166C59 85 132 33 220 33c92 0 161 56 161 134 0 75-68 133-162 133-22 0-44-4-63-10-22 20-55 31-88 32 24-24 32-44 33-64-27-23-42-55-42-92Z"/>
        <path id="small" d="M254 286c0-61 56-107 128-107 74 0 130 44 130 106 0 29-12 53-36 75 2 16 9 30 26 48-29 0-56-10-76-24-13 5-28 7-45 7-72 0-127-45-127-105Z"/>
        <path id="star" d="M0-29C4-9 7-5 24 0 8 4 4 10 0 29-4 10-8 4-24 0-7-5-4-9 0-29Z"/>
      </defs>
      <g strokeWidth="3.6">
        <path d="M30 365c-35 58 132 56 169 11 19-24-29-32-35-2-8 38 60 52 150 41" strokeDasharray="8 10"/>
        <path d="M35 142 9 131m35-10L19 97m42 8L44 71M508 220l28-16m-16 32 27-5" />
        <use href="#star" x="442" y="85" fill="#ffd653"/>
        <use href="#star" transform="translate(489 53) scale(.47)" fill="currentColor"/>
        <use href="#star" transform="translate(240 334) scale(.62)" fill="#ffd653"/>
        <path d="M135 29c-20-4-36 4-49 20m28-35C97 14 82 25 77 33"/>
      </g>
      <g className="big-face">
        <g transform="rotate(-9 215 168)">
          <use href="#big" x="1" y="9" fill="currentColor"/>
          <use href="#big" fill="var(--orange)"/>
          <path d="M65 180q29 105 162 96 108-7 150-98c-8 70-77 119-158 119-22 0-44-4-63-10q-32 30-81 32c18-16 29-39 29-62-25-21-37-48-39-77Z" fill="url(#dots)" stroke="none" opacity=".5"/>
          <path d="M99 123c12-26 30-38 55-48m15-5 8-2" stroke="#fff7df" strokeWidth="8"/>
          <g fill="#fffdf6">
            <ellipse cx="202" cy="141" rx="31" ry="45"/>
            <ellipse cx="264" cy="141" rx="31" ry="45"/>
          </g>
          <g fill="currentColor" stroke="none">
            <ellipse cx="213" cy="151" rx="16" ry="25"/>
            <ellipse cx="274" cy="151" rx="16" ry="25"/>
            <circle cx="218" cy="142" r="5" fill="white"/>
            <circle cx="279" cy="142" r="5" fill="white"/>
          </g>
          <path d="M173 192q37 23 94 4c-10 64-73 66-94-4Z" fill="currentColor"/>
          <path d="M198 230q17-25 48 1-21 25-48-1Z" fill="#ff9689" strokeWidth="3"/>
          <path d="m175 184-10 13m-24-10-6 9m19-8-6 9m147-12-6 9m19-10-6 9" strokeWidth="3.5"/>
        </g>
      </g>
      <g className="small-face">
        <g transform="rotate(8 382 288)">
          <use href="#small" x="1" y="8" fill="currentColor"/>
          <use href="#small" fill="#bfabff"/>
          <path d="M259 296c30 79 178 105 249-2q-4 40-35 64c2 17 8 29 23 46-27-2-51-10-69-23q-20 8-47 7c-65 0-113-39-121-92Z" fill="url(#dots)" stroke="none" opacity=".55"/>
          <path d="M418 203q30 6 47 30" stroke="#f6efff" strokeWidth="7"/>
          <path d="M299 273q16-42 38-3m43-1q16-39 38 0" strokeWidth="8"/>
          <path d="M324 301c15 36 67 35 83-3" strokeWidth="6"/>
          <path d="m296 292-6 9m18-9-6 9m124-12-6 9m18-10-6 9" strokeWidth="3.5"/>
        </g>
      </g>
      <g transform="translate(370 91) rotate(-10)">
        <path d="M1 36C1 14 23 0 56 0s55 14 55 36-22 35-54 35q-7 12-24 17l4-19C15 65 1 54 1 36Z" fill="#fffef9" strokeWidth="3.6"/>
        {[35,56,77].map(x => <circle key={x} cx={x} cy="36" r="6" fill="currentColor" stroke="none"/>)}
      </g>
    </svg>
  );
}
