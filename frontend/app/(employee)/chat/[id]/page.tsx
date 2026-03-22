"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ConversationList } from "@/components/chat/conversation-list";
import { ChatWindow } from "@/components/chat/chat-window";
import { useConversations } from "@/hooks/use-conversations";
import { useAuth } from "@/hooks/use-auth";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ConversationPage({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { conversations, isLoading, createConversation, deleteConversation } =
    useConversations();

  const handleNew = async () => {
    const conv = await createConversation("New conversation");
    router.push(`/chat/${conv.id}`);
  };

  const handleDelete = async (convId: string) => {
    await deleteConversation(convId);
    if (convId === id) {
      router.push("/chat");
    }
  };

  return (
    <div className="flex h-full">
      {/* Conversation sidebar */}
      <div className="w-72 border-r border-[#E5E7EB] flex flex-col bg-white overflow-hidden shrink-0">
        <ConversationList
          conversations={conversations}
          isLoading={isLoading}
          onNew={handleNew}
          onDelete={handleDelete}
        />
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <ChatWindow
          conversationId={id}
          userName={user?.display_name}
        />
      </div>
    </div>
  );
}
