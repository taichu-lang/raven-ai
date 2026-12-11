"use client";

import { toast } from "@heroui/react";
import { useRavenPlatform } from "base-ui/platform";
import { ImageEditorComposerContext, ImageEditorDrawer } from "hero-next/blocks/chat";
import { MediaContent, MediaID, Turn, useActiveTurn, useChatView, useImageEditor } from "hero-next/chat";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { uploadMedia } from "./api";
import { Composer, ImageEditRequest } from "./Composer";

/** The last edit sent in the session. */
interface SentEdit {
  /** The count of settled turns when the edit was sent: its turn comes after them. */
  since: number;
  /** The turn has not started yet. Once it has, an edit without a result after its turn is over failed. */
  sending: boolean;
}

/**
 * Hosts the image editor of a conversation: sends each edit as a new turn in image mode, the primary image
 * apart from the reference images, and moves the editor on to the result once it arrives. The turn lands in
 * the conversation like any other, so the user sees it there once the editor is closed.
 */
export function ImageEditor(props: { url: string; onTurnStarted: (id: string) => void }) {
  const open = useImageEditor((s) => s.open);

  // The editor belongs to this conversation: leaving it closes the editor.
  useEffect(() => () => useImageEditor.getState().close(), []);

  // Keyed by the open state: each editing session starts without an error or an edit in flight.
  return <ImageEditorSession key={String(open)} {...props} />;
}

function ImageEditorSession({ url, onTurnStarted }: { url: string; onTurnStarted: (id: string) => void }) {
  const t = useTranslations();
  const { baseUrl } = useRavenPlatform();
  const activeTurn = useActiveTurn((s) => s.turn);
  const turns = useChatView((s) => s.turns);
  const [edit, setEdit] = useState<SentEdit | null>(null);
  const pushed = useRef<string | undefined>(undefined);

  // The result of the last edit: in the open turn while it streams, in the settled turns after.
  const result = edit
    ? lastGeneratedImage([...turns.slice(edit.since), ...(activeTurn ? [activeTurn] : [])])
    : undefined;
  const error = edit && !edit.sending && !activeTurn && !result ? t("chat.imageEdit.failed") : undefined;

  // Move the editor on to the result, once per result: the user may pick another version afterwards.
  useEffect(() => {
    const id = result && (MediaID(result) ?? result.url);
    if (result && id !== pushed.current) {
      pushed.current = id;
      useImageEditor.getState().pushVersion(result);
    }
  }, [result]);

  // Uploads the mask of the painted region; the region is kept when the upload fails, so the user can retry.
  const prepare = async ({
    source,
    buildMask,
    clearMask,
  }: ImageEditorComposerContext): Promise<ImageEditRequest | null> => {
    const primary = MediaID(source);
    if (!primary) {
      return null;
    }

    const mask = await buildMask();
    let maskID: string | undefined;
    if (mask) {
      try {
        maskID = (await uploadMedia(baseUrl, mask, { name: "mask.png", purpose: "mask" })).id;
      } catch (err) {
        toast.danger(t("chat.imageEdit.failed"), {
          description: err instanceof Error ? err.message : undefined,
        });
        return null;
      }
    }

    setEdit({ since: turns.length, sending: true });
    clearMask();
    return { primary_image: primary, mask_image: maskID };
  };

  return (
    <ImageEditorDrawer
      error={error}
      composer={(context) => (
        <Composer
          url={url}
          onTurnStarted={(id) => {
            // The turn is open: from now on, an edit without a result once the turn is over failed.
            setEdit((current) => current && { ...current, sending: false });
            onTurnStarted(id);
          }}
          edit={{ disabled: !context.ready, prepare: () => prepare(context) }}
        />
      )}
    />
  );
}

/** The last image the assistant produced in the turns, by the image model or a tool. */
function lastGeneratedImage(turns: Turn[]): MediaContent | undefined {
  for (const turn of [...turns].reverse()) {
    for (const message of [...turn.messages].reverse()) {
      if (message.role === "user") {
        continue;
      }

      for (const content of [...message.contents].reverse()) {
        if (content.type === "media" && content.url) {
          return content;
        }

        if (content.type === "tool_call") {
          const image = content.media?.findLast((m) => m.url);
          if (image) {
            return image;
          }
        }
      }
    }
  }

  return undefined;
}
