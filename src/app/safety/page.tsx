import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Safety",
  description:
    "How to stay safe while chatting with strangers online: what not to share, how to block someone, and what to do if something goes wrong.",
};

export default function SafetyPage() {
  return (
    <PageShell
      eyebrow="Safety"
      title="Talk to strangers. Protect yourself first."
      intro="Anonymous conversation is rewarding, and it deserves a little common sense. These are the rules we would give a friend before they pressed start."
    >
      <h2>Never share identifying information</h2>
      <p>
        A stranger does not need your full name, your home address, your workplace, your school,
        your phone number or any financial details. If someone keeps pushing for them, that is
        reason enough to leave.
      </p>
      <p>
        Photographs can carry more than you think. Metadata, landmarks in the background, a
        school badge on a jacket — all of it can identify you.
      </p>

      <h2>Nothing you send is retrievable</h2>
      <p>
        Treat everything you type, and everything you show on camera, as something the other
        person could keep. Strangerly stores none of it, but the person on the other side can
        screenshot or record. Never send anything you would not be comfortable with a stranger
        keeping.
      </p>

      <h2>Block early, block often</h2>
      <p>
        If someone is aggressive, sexual, hateful or simply making you uncomfortable, press
        Block &amp; next. The connection closes immediately and you will not be matched with that
        person again on the same device.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        Stop the conversation. Take a screenshot if you need a record for yourself. If you
        believe a crime has been committed, or someone is threatening you, contact your local
        police. If you are under 18 and someone has sexualised the conversation, report it to the
        platform you are using and to a trusted adult.
      </p>

      <h2>Looking after yourself</h2>
      <p>
        Talking to strangers can be a wonderful way to spend an evening, and it can also be
        exhausting. If a conversation leaves you feeling worse, that is a signal to close the tab
        and do something else. The internet will still be there tomorrow.
      </p>
    </PageShell>
  );
}
