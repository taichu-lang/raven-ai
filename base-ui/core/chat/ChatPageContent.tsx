"use client";

import { Composer, getConversation } from "base-ui/chat";
import { attachmentsRequest } from "base-ui/hooks/useAttachments";
import { useConversationMutations } from "base-ui/hooks/useConversationMutations";
import { useDraftMessage } from "base-ui/hooks/useDraftMessage";
import { useEventSource } from "base-ui/hooks/useEventSource";
import { useRavenPlatform } from "base-ui/platform";
import { ChatTurnList, ChatTurnListHandler, ScrollBottomButton } from "hero-next/blocks/chat";
import { useChatViewActions } from "hero-next/chat";
import { useTranslations } from "next-intl";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImageEditor } from "./ImageEditor";

export function ChatPageContent({ slug }: { slug: string }) {
  const t = useTranslations();
  const { sendChatMessage } = useEventSource();
  const turnListHandler = useRef<ChatTurnListHandler>(null);
  const [atBottom, setAtBottom] = useState<boolean>(false);
  const { setConversation } = useConversationMutations();
  const { hydrate, setLoading } = useChatViewActions();
  const { baseUrl } = useRavenPlatform();

  // The conversation that this page instance has already initialized. React invokes mount effects
  // twice in development, and the first invocation clears the draft, so without this guard the
  // second one would mistake a new conversation for a history navigation.
  const initializedRef = useRef<string | null>(null);

  const handleTurnStarted = useCallback((id: string) => {
    turnListHandler.current?.stickToMessage(id);
  }, []);

  const fetchConversation = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getConversation(baseUrl, slug);
      if (response) {
        setConversation(response);
        hydrate(response.turns);
      }
    } finally {
      setLoading(false);
    }
  }, [setLoading, baseUrl, setConversation, hydrate, slug]);

  useEffect(() => {
    if (initializedRef.current === slug) {
      return;
    }

    initializedRef.current = slug;

    const { message, clearDraft } = useDraftMessage.getState();
    // A matching draft means the message was submitted from the landing page, which only stores it
    // and navigates here; the conversation itself is created by this first turn. sendChatMessage
    // registers the request's AbortController in this page's ActiveTurnContext, so the cancel button
    // below works for the first turn even though it was submitted by another page's composer.
    if (message?.conversationID === slug) {
      clearDraft();
      sendChatMessage(
        {
          text: message.content,
          ...attachmentsRequest(message.attachments ?? []),
          metadata: {
            // skills: message.skills,
            ...message.param,
          },
        },
        `${baseUrl}/api/v1/chat/${slug}`,
        handleTurnStarted,
      );
      return;
    }

    // Either navigated from the history list, or the draft belongs to another conversation.
    clearDraft();
    fetchConversation();
  }, [baseUrl, fetchConversation, slug, sendChatMessage, handleTurnStarted]);

  return (
    <React.Fragment>
      <div className="flex-1">
        <ChatTurnList handleRef={turnListHandler} scrollPositionListener={setAtBottom} />
      </div>
      {/* Composer bleeds over the page padding (px-3 / md:px-6), so it covers the message list when scrolling to top.*/}
      <div className="sticky bottom-0 left-0 z-10 -mx-3 md:-mx-6">
        <ScrollBottomButton onClick={() => turnListHandler.current?.scrollToBottom()} visible={!atBottom} />
        <Composer url={`${baseUrl}/api/v1/chat/${slug}`} onTurnStarted={handleTurnStarted} />
        {/* Keep the tip, and so the composer, above the home indicator. */}
        <p className="text-background-inverse bg-background pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-xs">
          {t("chat.reliabilityTip")}
        </p>
      </div>
      <ImageEditor url={`${baseUrl}/api/v1/chat/${slug}`} onTurnStarted={handleTurnStarted} />
    </React.Fragment>
  );
}
