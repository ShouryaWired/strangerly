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
        directly between the two browsers taking part, using WebRTC. We do not receive, store or
        read your messages or your video.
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
        To make the app work, your own browser keeps a small amount of data on your device: your
        sound preference, your confirmation that you are 13 or older, and the list of peer
        identifiers you have blocked. This data never leaves your device, and clearing your
        browser data removes it.
      </p>

      <h2>What third parties can see</h2>
      <p>
        To establish a peer-to-peer connection, the two browsers need to exchange small
        connection hints through a signalling service. That service sees a random identifier and
        your IP address, in the same way any website you visit does. It does not see the content
        of your conversation. Video and audio may also pass through standard WebRTC relay servers
        when a direct connection is not possible; those relays carry encrypted media and cannot
        read it.
      </p>

      <h2>Cookies and analytics</h2>
      <p>
        Strangerly does not set advertising cookies and does not run third-party analytics inside
        the chat. Your hosting provider may keep standard, aggregate technical logs such as
        requests for pages, as almost every website does.
      </p>

      <h2>Children</h2>
      <p>
        Strangerly is for adults only. If you are under 13, please do not use this site. If you
        believe a minor has used the service, contact us and we will look into it.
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
