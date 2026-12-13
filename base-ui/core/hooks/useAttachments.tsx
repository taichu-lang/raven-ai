import { mediaKind } from "hero-next/chat";
import { create } from "zustand";

/** A media of the library attached to the next message, with its url for the preview. */
export interface Attachment {
  id: string;
  url: string;
  mediaType: string;
  name?: string;
}

// Mirrors the backend limit of attachments per message.
export const MAX_ATTACHMENTS = 8;

/**
 * The attachments of the composer. They live in a global store so that they survive the landing page ->
 * conversation page navigation of the first message, like the image mode.
 */
interface AttachmentsValue {
  attachments: Attachment[];
  // Uploads in flight, shown as placeholders.
  uploading: number;

  add: (attachment: Attachment) => void;
  remove: (id: string) => void;
  clear: () => void;
  // Drops the documents, ex: as the image mode, which takes images only, is entered.
  removeNonImages: () => void;
  setUploading: (delta: number) => void;
}

export const useAttachments = create<AttachmentsValue>((set) => ({
  attachments: [],
  uploading: 0,

  add: (attachment) => {
    set((s) =>
      s.attachments.some((a) => a.id === attachment.id) || s.attachments.length >= MAX_ATTACHMENTS
        ? s
        : { attachments: [...s.attachments, attachment] },
    );
  },

  remove: (id) => {
    set((s) => ({ attachments: s.attachments.filter((a) => a.id !== id) }));
  },

  clear: () => {
    set({ attachments: [] });
  },

  removeNonImages: () => {
    set((s) => ({ attachments: s.attachments.filter((a) => mediaKind(a.mediaType) === "image") }));
  },

  setUploading: (delta) => {
    set((s) => ({ uploading: Math.max(0, s.uploading + delta) }));
  },
}));

/** Takes the media ids of the attachments for a request and empties the composer. */
export function takeAttachmentIDs(): string[] {
  const { attachments, clear } = useAttachments.getState();
  clear();
  return attachments.map((a) => a.id);
}
