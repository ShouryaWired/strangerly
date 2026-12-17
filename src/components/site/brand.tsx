import Link from "next/link";

export function Brand({ onHome }: { onHome?: () => void }) {
  const logo = (
    <>
      <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true">
        <path d="M4 20C4 10 12 4 22 4s18 6 18 16-8 17-18 17l-6-1-9 5 2-10C6 28 4 25 4 20Z" fill="var(--orange)" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round"/>
        <g fill="currentColor">
          <ellipse cx="17" cy="17" rx="1.8" ry="3.6"/>
          <ellipse cx="27" cy="17" rx="1.8" ry="3.6"/>
        </g>
        <path d="M14.5 23q7.5 10 15 0" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round"/>
      </svg>
      strangerly
    </>
  );
  return onHome ? (
    <button className="brand" aria-label="Strangerly home" onClick={onHome}>{logo}</button>
  ) : (
    <Link href="/" className="brand" aria-label="Strangerly home">{logo}</Link>
  );
}
