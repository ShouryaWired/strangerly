import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "Strangerly privacy policy: what we collect (almost nothing), what we never collect, and how peer-to-peer messaging changes the usual privacy equation.",
};

export default function PrivacyPage() {
  return (
    <PageShell
      eyebrow="Privacy"
      title="We cannot read your messages. That is the point."
      intro="This page explains what little information Strangerly handles, and why the usual privacy-policy language about message retention does not really apply here."
    >
      <h2>The short version</h2>
      <p>
        Strangerly has no user accounts and no message database. Conversations are carried
        directly over WebRTC. If a text chat pairs two tabs of the same browser,
        the tabs can exchange text locally when WebRTC stalls. We do not receive, store
        or read your messages or your video.
      </p>

      <h2>What we do not collect</h2>
      <ul>
        <li>Names, email addresses, phone numbers or passwords — there are no accounts.</li>
        <li>The text of your messages, which travel peer to peer.</li>
        <li>Your video or audio, which travel peer to peer.</li>
        <li>A list of who you talked to, because we never see who you talked to.</li>
        <li>Advertising profiles or cross-site tracking identifiers.</li>
      </ul>

      <h2>What the browser stores locally</h2>
      <p>
        Your browser keeps your sound preference and up to 250 blocked session identifiers
        locally. Clearing site data removes them. Each chat partner receives a random session
        identifier so they can block that session. Reloading the app creates a new identifier.
        The most recent 500 messages stay in memory until you leave or start another chat.
      </p>

      <h2>What third parties can see</h2>
      <p>
        To establish a peer-to-peer connection, the two browsers need to exchange small
        connection details through the PeerJS signalling service. This service sees IP
        addresses and connection identifiers, including the room code for a private room.
        Direct connections can also reveal your IP address to your chat partner.
        If a relay is configured, the browser requests connection credentials from
        its provider when a search starts. The provider sees the browser’s IP address.
        When a direct connection fails, a WebRTC relay can forward encrypted messages,
        video and audio without reading their contents.
      </p>

      <h2>Cookies and analytics</h2>
      <p>
        Strangerly does not set advertising cookies and does not run third-party analytics inside
        the chat. Your hosting provider may keep standard, aggregate technical logs such as
        requests for pages, as almost every website does.
      </p>

      <h2>Changes</h2>
      <p>
        If this policy changes, the new version will be published on this page. Because we do not
        have accounts, there is no way to notify you individually — the version you see here is
        always the current one.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy can be sent to{" "}
        <a href="mailto:privacy@strangerly.app">privacy@strangerly.app</a>.
      </p>
    </PageShell>
  );
}
