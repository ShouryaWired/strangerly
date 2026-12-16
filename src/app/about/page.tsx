import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "About",
  description:
    "What Strangerly is, why it exists, and how anonymous peer-to-peer conversation works without a server storing anything.",
};

export default function AboutPage() {
  return (
    <PageShell
      eyebrow="About"
      title="A quieter way to meet someone new."
      intro="Strangerly exists because talking to someone you have never met is one of the most human things you can do online, and almost every place that offers it also wants something from you first."
    >
      <h2>The idea</h2>
      <p>
        Pick text or video and wait for someone who has chosen the same mode.
        You can also invite one friend with a private room link. Neither of you needs
        an account. Strangerly keeps no message history, but the other person can save
        or record what you share.
      </p>

      <h2>How it works underneath</h2>
      <p>
        Strangerly uses WebRTC, the same real-time technology that powers browser video calls.
        Your browser connects directly to the other person&rsquo;s browser. A small signalling
        service helps the two browsers find each other, but it never carries your messages and it
        never sees your video.
      </p>
      <p>
        Because there is no chat server, there is also no message database, no conversation log
        and no advertising profile built from what you said.
      </p>

      <h2>What we ask of you</h2>
      <p>
        Be kind, and keep yourself safe. Do not share personal information with a
        stranger, and do not send anything you would not want forwarded. Block anyone who makes
        you uncomfortable, and leave whenever you want to.
      </p>

      <h2>Who makes this</h2>
      <p>
        Strangerly is a small, independent project. It is free to use, has no premium tier, and
        is not owned by a larger company.
      </p>
    </PageShell>
  );
}
