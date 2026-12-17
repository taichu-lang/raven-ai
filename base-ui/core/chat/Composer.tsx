"use client";

import { Chip, toast } from "@heroui/react";
import { takeAttachmentIDs, useAttachments } from "base-ui/hooks/useAttachments";
import { useDraftMessage } from "base-ui/hooks/useDraftMessage";
import { useEventSource, type ImageParams } from "base-ui/hooks/useEventSource";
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
import { ActionSelector, ImageModeActions, ImageQualitySelector } from "./ActionSelector";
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
  } else if (runningToolCalls > 0) {
    // Checked before the status, which stays "streaming" or "reasoning" while the tools run.
    node = (
      <>
        <Chip size="sm" className="shrink-0 px-0.5">
          <Chip.Label className="text-xs">{runningToolCalls}</Chip.Label>
        </Chip>
        {t("chat.runningTools")}
      </>
    );
  } else if (status === "sending") {
    node = t("chat.initializingAgent");
  } else if (status === "reasoning") {
    node = t("chat.thinking");
  } else if (status === "streaming") {
    node = t("chat.modelProcessing");
  }

  if (node) {
    return (
      <ChatComposerDrawer className="text-muted items-center gap-2 text-xs">
        <Loading size="xs" />
        {node}
      </ChatComposerDrawer>
    );
  }

  return null;
}

function ComposerFootActions() {
  const kind = useGenerativeMode((s) => s.kind);
  return (
    <>
      <ActionSelector kind={kind} />
      <ImageModeActions />
    </>
  );
}

/** The image model takes at most 6 images: the edited image and 5 references. */
const MAX_EDIT_REFERENCES = 5;

/** The image edit params of a request, without the prompt and the reference images. */
export type ImageEditRequest = Pick<ImageParams, "primary" | "mask">;

/**
 * Turns the composer into the composer of an image edit: the attachments are the reference images, and the
 * request always runs the image model on the edited image.
 */
export interface ComposerImageEdit {
  /** The edit cannot be sent yet, ex: the image is loading. */
  disabled?: boolean;
  /** Builds the edit fields of the request as it is sent; null cancels the send. */
  prepare: () => Promise<ImageEditRequest | null>;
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

export function Composer({
  url,
  onTurnStarted,
  edit,
}: {
  url: string;
  onTurnStarted: (id: string) => void;
  edit?: ComposerImageEdit;
}) {
  const t = useTranslations();
  const { sendChatMessage } = useEventSource();
  const status = useActiveTurn((s) => s.status);
  const loading = useChatView((s) => s.loading);
  const selections = useChatView((s) => s.selections);
  const { clearSelections } = useChatViewActions();
  const placeholder = usePlaceholder();
  const disabled = loading || status !== "idle";
  const editing = edit !== undefined;

  // The image edit takes images only as references, so the attached documents are dropped as it opens.
  React.useEffect(() => {
    if (editing) {
      useAttachments.getState().removeNonImages();
    }
  }, [editing]);

  if (edit) {
    // The prompt is sent as typed: the image model takes no skills. The aspect ratio is left out, so the edit
    // keeps the size of the image.
    const handleEdit = async ({ text }: ChatComposerValue): Promise<boolean> => {
      if (useAttachments.getState().attachments.length > MAX_EDIT_REFERENCES) {
        toast.danger(t("chat.imageEdit.tooManyReferences", { max: MAX_EDIT_REFERENCES }));
        return false;
      }

      const params = await edit.prepare();
      if (!params) {
        return false;
      }

      sendChatMessage(
        {
          prompt: text,
          image_params: { ...params, quality: useGenerativeMode.getState().imageQuality },
          attachments: takeAttachmentIDs(),
        },
        url,
        onTurnStarted,
      );
      return true;
    };

    return (
      <ChatComposer
        onSubmit={handleEdit}
        input={{ placeholder: t("chat.imageEdit.prompt") }}
        drawer={<NotificationDrawer url={url} />}
        headerActions={<AttachmentList />}
        // An image edit runs the image model whatever the mode.
        footActions={
          <>
            <ActionSelector kind="image" />
            <ImageQualitySelector />
          </>
        }
        footContext={<ModelSelector kind="image" />}
        disabled={disabled || edit.disabled}
      />
    );
  }

  const handleSubmit = ({ markdown, skills }: ChatComposerValue) => {
    sendChatMessage(
      {
        // markdown inline each skill as `<skill>` xml, same as the draft (first message) path.
        prompt: markdown,
        attachments: takeAttachmentIDs(),
        ...buildGenerativeParam({
          skills,
          selections: selections.length > 0 ? selections : undefined,
        }),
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
      disabled={disabled}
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
      request: {
        prompt: markdown,
        attachments: takeAttachmentIDs(),
        ...buildGenerativeParam({ skills }),
      },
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
