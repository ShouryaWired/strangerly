import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "About",
  description:
    "What Strangerly is, why it exists, and how anonymous chat works without a message history.",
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
        Random text chat can use a shared queue. After two browsers match, they exchange
        temporary keys and send encrypted messages through the matching service.
        Private rooms and video use WebRTC. Sites without a shared queue use WebRTC for
        random text chat as well.
      </p>
      <p>
        Strangerly does not save a conversation log or build advertising profiles.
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
