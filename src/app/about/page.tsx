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
        Most &ldquo;talk to strangers&rdquo; sites ask for an account, an email address or a
        profile before you can say hello. Then they keep what you wrote. We think that is the
        wrong trade. A conversation between two strangers should not require a registration form,
        and it should not leave a record behind.
      </p>
      <p>
        So Strangerly is built the other way around. You press start, you are matched, you talk.
        When you leave, there is nothing left to delete, because nothing was ever saved.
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
        Be an adult, be kind, and keep yourself safe. Do not share personal information with a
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
