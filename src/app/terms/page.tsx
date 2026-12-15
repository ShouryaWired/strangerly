import type { Metadata } from "next";
import { PageShell } from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "Terms of use for Strangerly: who may use the service, what is not allowed, and what responsibilities you accept when you start a chat.",
};

export default function TermsPage() {
  return (
    <PageShell
      eyebrow="Terms"
      title="The rules of the room."
      intro="By starting a conversation on Strangerly you accept these terms. They are short, and most of them are just ordinary decency written down."
    >
      <h2>1. Who may use Strangerly</h2>
      <p>
        Strangerly is for people aged 18 and over. By pressing start, you confirm that you are an
        adult in your jurisdiction and that you are legally allowed to use this service.
      </p>

      <h2>2. What you may not do</h2>
      <ul>
        <li>Harass, threaten, stalk or intimidate another person.</li>
        <li>Share sexual content involving minors, or any illegal material.</li>
        <li>Share someone else&rsquo;s personal information without their consent.</li>
        <li>Use the service to scam, defraud or solicit money.</li>
        <li>Attempt to disrupt, overload or reverse engineer the service.</li>
        <li>Impersonate another person or misrepresent who you are.</li>
      </ul>

      <h2>3. Your responsibility</h2>
      <p>
        You are responsible for what you type and what you show on camera. Because conversations
        are peer to peer, we cannot review, moderate or retrieve them. If you break the law, that
        is between you and the authorities.
      </p>

      <h2>4. The service is provided as is</h2>
      <p>
        Strangerly is free and provided without warranty of any kind. We do not guarantee that
        the service will always be available, that every match will succeed, or that a
        conversation will be pleasant. We may change or discontinue the service at any time.
      </p>

      <h2>5. No liability for other users</h2>
      <p>
        We do not control what other people say or do. To the fullest extent permitted by law,
        Strangerly is not liable for any damage arising from your use of the service or from the
        conduct of another user.
      </p>

      <h2>6. Blocking and moderation</h2>
      <p>
        Because no conversation is stored, moderation happens on your device: you can block any
        user, and you will not be matched with them again on that device. We may also restrict
        access to the service for anyone who abuses it.
      </p>

      <h2>7. Changes to these terms</h2>
      <p>
        We may update these terms. The version published at this URL is the version that applies.
        If you do not agree with it, please stop using the service.
      </p>

      <h2>8. Contact</h2>
      <p>
        Questions about these terms can be sent to{" "}
        <a href="mailto:legal@strangerly.app">legal@strangerly.app</a>.
      </p>
    </PageShell>
  );
}
