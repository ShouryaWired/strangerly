# Strangerly — Talk to someone new

Anonymous conversations with strangers, in text or video. No account, no names, no history.

**Live:** https://strangerlychat.vercel.app — runs as a fully static app, hostable anywhere for free (Vercel, GitHub Pages, Netlify, any static bucket).

## Why it is different

Most "talk to strangers" sites copy every message to a database. Strangerly cannot, because it does not have one. Conversations are carried directly between the two browsers taking part, using WebRTC. When the tab closes, the conversation stops existing.

- **Anonymous by default** — no email, no phone number, no profile.
- **Text or video** — start with words, turn the camera on when it feels right.
- **Nothing stored** — messages travel peer to peer; there is no server-side log.
- **Skip in one tap** — press `Esc` at any time to meet someone new.
- **Private rooms** — create a room and share the link to chat with someone you know.
- **Block & next** — block anyone instantly; you will not be matched with them again on that device.

## How matching works (no backend)

There is no chat server and no database. Two browsers find each other through a free public WebRTC signalling broker (PeerJS), then talk directly.

- **Random match** — everyone who presses start in the same time window lands in the same lobby, structured into numbered slots. Each browser claims a random slot and probes the other slots in parallel; the first peer to answer becomes your stranger. Only lower slots reach out to higher slots, which guarantees exactly one connection per pair.
- **Private rooms** — the creator holds a fixed peer ID derived from a short room code. Anyone with the link (`/chat?room=CODE`) connects to it directly.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, static export) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) with a custom warm-paper design system
- [PeerJS](https://peerjs.com) for WebRTC signalling, data channels and media calls
- No backend, no database, no analytics inside the chat

## Design

Light, editorial, professional: warm paper surfaces, ink typography and a single terracotta accent. The UI follows the [ui-skills.com](https://www.ui-skills.com/) playbook:

- balanced headings (`text-balance`) and readable body copy (`text-pretty`)
- tabular numerals for timers and codes so digits never jitter
- 44px+ touch targets on every control, visible keyboard focus rings
- subtle press feedback (`:active` scale), ease-out entrances, staggered first-load hero animation
- one accent colour per view, depth via shadows (not glow), solid modal backdrops
- visible labels on form fields, status never conveyed by colour alone

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build      # static export to ./out
```

## Project structure

```
src/
  app/                 # routes: landing, /chat, /about, /safety, /privacy, /terms
  components/
    chat/chat-client   # the full chat experience (start, searching, conversation)
    site/              # landing page pieces and shared page shell
  lib/
    engine.ts          # peer-to-peer matching + messaging engine
    use-chat.ts        # React hook wrapper around the engine
    sound.ts           # tiny WebAudio blips (no audio files)
```

## Safety

The service is 13+. Users are asked not to share personal information, and blocking is immediate and local to the device — because nothing is stored, there is nothing to moderate after the fact. See `/safety` on the site.

## License

MIT
