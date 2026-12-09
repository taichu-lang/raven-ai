"use client";

import { Chip } from "@heroui/react";
import { attachmentsRequest, takeAttachments } from "base-ui/hooks/useAttachments";
import { useDraftMessage } from "base-ui/hooks/useDraftMessage";
import { useEventSource } from "base-ui/hooks/useEventSource";
import { useRavenPlatform } from "base-ui/platform";
import {
  ChatComposer,
  ChatComposerDrawer,
  ChatComposerValue,
  ChatSelectionList,
  useActiveTurn,
  useChatView,
  useChatViewActions,
} from "hero-next/chat";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { uuid } from "hero-next/utils";
import { useTranslations } from "next-intl";
import React from "react";
import { buildGenerativeParam, useGenerativeMode } from "../hooks/useGenerativeMode";
import { ActionSelector, ImageModeActions } from "./ActionSelector";
import { AttachmentList } from "./Attachments";
import { ConfirmationPanel } from "./ConfirmationPanel";
import { ModelSelector } from "./ModelSelector";

function NotificationDrawer({ url }: { url: string }) {
  const t = useTranslations();
  const status = useActiveTurn((s) => s.status);
  const runningToolCalls = useActiveTurn((s) => s.runningToolCalls);
  const confirmation = useActiveTurn((s) => s.confirmation);
  const loading = useChatView((s) => s.loading);
  const { sendChatMessage } = useEventSource();

  // Human-in-the-loop: the agent is waiting for the user to answer its questions.
  // Only a single HumanConfirmation is supported for now.
  if (status === "approval" && confirmation.length > 0) {
    return (
      <ChatComposerDrawer>
        <ConfirmationPanel
          confirmation={confirmation[0]}
          // Resume the paused turn: same endpoint, no new user message, only the answers.
          onSubmit={(answers) =>
            sendChatMessage({ resume: { id: confirmation[0].id, name: confirmation[0].name, answers } }, url)
          }
        />
      </ChatComposerDrawer>
    );
  }

  let node: React.ReactNode = null;
  if (loading) {
    node = t("chat.loadingConversation");
  } else if (status === "sending") {
    node = t("chat.initializingAgent");
  } else if (status === "reasoning") {
    node = t("chat.thinking");
  } else if (status === "streaming") {
    node = t("chat.modelProcessing");
  } else if (runningToolCalls > 0) {
    node = (
      <>
        <Chip>{runningToolCalls}</Chip>
        {t("chat.runningTools")}
      </>
    );
  }

  if (node) {
    return (
      <ChatComposerDrawer className="text-muted gap-2 text-xs">
        <Loading size="xs" />
        {node}
      </ChatComposerDrawer>
    );
  }

  return null;
}

function ComposerFootActions() {
  return (
    <>
      <ActionSelector />
      <ImageModeActions />
    </>
  );
}

function ComposerHeaderActions() {
  return (
    <>
      <AttachmentList />
      <ChatSelectionList />
    </>
  );
}

// In image mode the composer picks the image model, the main model of the turn.
function ComposerModelSelector() {
  const kind = useGenerativeMode((s) => s.kind);
  return <ModelSelector kind={kind} />;
}

function usePlaceholder() {
  const t = useTranslations();
  const kind = useGenerativeMode((s) => s.kind);
  return kind === "image" ? t("chat.imagePlaceholder") : t("chat.placeholder");
}

export function Composer({ url, onTurnStarted }: { url: string; onTurnStarted: (id: string) => void }) {
  const { sendChatMessage } = useEventSource();
  const status = useActiveTurn((s) => s.status);
  const loading = useChatView((s) => s.loading);
  const selections = useChatView((s) => s.selections);
  const { clearSelections } = useChatViewActions();
  const placeholder = usePlaceholder();

  const handleSubmit = ({ markdown, skills }: ChatComposerValue) => {
    sendChatMessage(
      {
        // markdown inline each skill as `<skill>` xml, same as the draft (first message) path.
        text: markdown,
        ...attachmentsRequest(takeAttachments()),
        metadata: {
          skills,
          selections: selections.length > 0 ? selections : undefined,
          ...buildGenerativeParam(),
        },
      },
      url,
      onTurnStarted,
    );
    // The selections are context for this message only.
    clearSelections();
  };

  return (
    <ChatComposer
      onSubmit={handleSubmit}
      input={{ placeholder }}
      drawer={<NotificationDrawer url={url} />}
      headerActions={<ComposerHeaderActions />}
      footActions={<ComposerFootActions />}
      footContext={<ComposerModelSelector />}
      disabled={loading || status !== "idle"}
    />
  );
}

export function DraftComposer() {
  const router = useRouter();
  const { conversationRouter } = useRavenPlatform();
  const placeholder = usePlaceholder();

  const handleSubmit = ({ skills, markdown }: ChatComposerValue) => {
    // Store the draft and navigate; the slug page's ChatPageContent sends it. No request
    // starts here, so no AbortController is involved — the controller is created by
    // sendChatMessage inside the slug page's ChatContext, where the cancel button can reach it.
    const { setDraft } = useDraftMessage.getState();
    const cid = uuid();
    setDraft({
      conversationID: cid,
      content: markdown,
      // skills,
      param: buildGenerativeParam(),
      attachments: takeAttachments(),
    });
    router.push(conversationRouter(cid));
  };

  // No ChatContext here.
  return (
    <ChatComposer
      onSubmit={handleSubmit}
      input={{ placeholder }}
      headerActions={<AttachmentList />}
      footActions={<ComposerFootActions />}
      footContext={<ComposerModelSelector />}
    />
  );
}
