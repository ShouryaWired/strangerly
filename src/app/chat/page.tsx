import type { Metadata } from "next";
import ChatClient from "@/components/chat/chat-client";

export const metadata: Metadata = {
  title: "Chat with a stranger",
  description:
    "Start an anonymous conversation with a stranger right now. Text or video, no account, no history. Skip any time with Esc.",
};

export default function ChatPage() {
  return <ChatClient />;
}
