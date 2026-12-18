"use client";

import { useConversationMutations } from "base-ui/hooks/useConversationMutations";
import { useEffect } from "react";

export function ChatNav() {
  const { conversation, clearConversation } = useConversationMutations();

  useEffect(() => {
    return () => {
      clearConversation();
    };
  }, [clearConversation]);

  return (
    // On mobile the title is shown by the AppShell's mobile header instead.
    <div className="border-default bg-background sticky top-0 left-0 z-10 hidden h-appbar shrink-0 items-center border-b px-4 md:flex">
      {conversation.title && <p className="text-sm">{conversation.title}</p>}
    </div>
  );
}
