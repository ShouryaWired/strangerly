import Link from "next/link";
import { Brand } from "./brand";

export function Footer() {
  return (
    <footer className="wrap footer">
      <span>© {new Date().getFullYear()} Strangerly</span>
      <nav aria-label="Footer">
        <Link href="/about">About</Link>
        <Link href="/safety">Safety</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </footer>
  );
}

export function PageShell({ eyebrow, title, intro, children }: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="wrap bar">
        <Brand />
        <Link href="/chat" className="btn compact primary">Start chatting</Link>
      </header>
      <main className="article">
        <p className="kicker">{eyebrow}</p>
        <h1>{title}</h1>
        {intro && <p className="lead">{intro}</p>}
        {children}
      </main>
      <Footer />
    </>
  );
}
