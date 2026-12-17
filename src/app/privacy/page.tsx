import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How Strangerly connects people, routes messages and handles chat data.",
};

export default function PrivacyPage() {
  return (
    <PageShell
      eyebrow="Privacy"
      title="What happens to your chat?"
      intro="Strangerly has no accounts or message database. Your partner can still save or record what you share."
    >
      <h2>The short version</h2>
      <p>
        Random text chats can use a matching server operated on Cloudflare. Your browser
        encrypts messages before forwarding them through this server. It handles connection
        metadata such as IP addresses, temporary public keys, pairings, timing and message
        sizes. The app keeps routing details while sockets are open and does not save a
        transcript. The key exchange relies on the matching service and does not verify
        the other person’s identity.
      </p>
      <p>
        Private rooms, video and deployments without a matching server use WebRTC.
        Two tabs in the same browser can also exchange text locally.
      </p>

      <h2>What Strangerly does not save</h2>
      <ul>
        <li>Names, email addresses, phone numbers or passwords — there are no accounts.</li>
        <li>The text of your messages.</li>
        <li>Your video or audio.</li>
        <li>A history of your chat partners.</li>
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

      <h2>Activity counts</h2>
      <p>
        On the home and chat screens, a separate connection counts open tabs and
        reports activity such as searching, chatting, video, errors and blocking.
        Everyone sees online and searching totals. The administrator can see temporary
        session labels, current activity and elapsed time. We keep hourly totals for up to
        31 days, including coarse referral source, device type and country. A last-visit
        date stored in your browser helps estimate daily and returning browsers.
        Activity counts do not include chat content, room codes or partner identifiers.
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
