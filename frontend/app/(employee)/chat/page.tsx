"use client";

import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { ConversationList } from "@/components/chat/conversation-list";
import { useConversations } from "@/hooks/use-conversations";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function ChatPage() {
  const router = useRouter();
  const { conversations, isLoading, createConversation, deleteConversation } =
    useConversations();

  const handleNew = async () => {
    const conv = await createConversation("New conversation");
    router.push(`/chat/${conv.id}`);
  };

  return (
    <div className="flex h-full">
      {/* Conversation sidebar */}
      <div className="w-72 border-r border-[#E5E7EB] flex flex-col bg-white overflow-hidden">
        <ConversationList
          conversations={conversations}
          isLoading={isLoading}
          onNew={handleNew}
          onDelete={deleteConversation}
        />
      </div>

      {/* Empty state */}
      <div className="flex-1 flex items-center justify-center bg-[#F3F6F8]">
        <EmptyState
          icon={<MessageSquare className="w-6 h-6" />}
          title="Select or start a conversation"
          description="Ask questions about your company knowledge, meeting notes, and documents — all in one place."
          action={
            <Button onClick={handleNew} size="lg">
              Start new conversation
            </Button>
          }
        />
      </div>
    </div>
  );
}
