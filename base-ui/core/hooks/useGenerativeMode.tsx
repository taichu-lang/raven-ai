import { ModelKind, ModelRef } from "base-ui/types/models";
import { ImageAspectRatio, ImageQuality } from "hero-next/chat";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useAttachments } from "./useAttachments";
import type { ChatRequest, TextParams } from "./useEventSource";

/**
 * The generative mode of the composer. While kind is 'image', the image model is the main model: every message
 * creates or edits an image. Chat, the message goes to the chat model, which can still look at the images or
 * create one with the image tool.
 *
 * The kind is not reset after a message is sent, so the user can keep refining the image ("make the sky
 * purple") and leave the mode explicitly to talk about the result. It lives in a global store so that it
 * survives the landing page -> conversation page navigation of the first message.
 *
 * The model of each kind is the main model of a turn of that kind. Only the models are persisted: the kind, the
 * aspect ratio and the quality belong to the session.
 */
interface GenerativeModeValue {
  kind: ModelKind;
  aspectRatio: ImageAspectRatio;
  // The fastest by default.
  imageQuality: ImageQuality;
  // Selected chat model, null means "auto".
  textModel: ModelRef | null;
  // Selected image model, null means the server default. It runs the image mode and the image tool.
  imageModel: ModelRef | null;

  setMode: (kind: ModelKind) => void;
  setAspectRatio: (ratio: ImageAspectRatio) => void;
  setImageQuality: (quality: ImageQuality) => void;
  setTextModel: (model: ModelRef | null) => void;
  setImageModel: (model: ModelRef | null) => void;
}

export const useGenerativeMode = create<GenerativeModeValue>()(
  persist(
    (set) => ({
      kind: "text",
      aspectRatio: "1:1",
      imageQuality: "low",
      textModel: null,
      imageModel: null,

      setMode: (kind) => {
        // The image model takes images only, so the attached documents are dropped as the mode is entered.
        if (kind === "image") {
          useAttachments.getState().removeNonImages();
        }

        set({ kind });
      },

      setAspectRatio: (aspectRatio) => {
        set({ aspectRatio });
      },

      setImageQuality: (imageQuality) => {
        set({ imageQuality });
      },

      setTextModel: (textModel) => {
        set({ textModel });
      },

      setImageModel: (imageModel) => {
        set({ imageModel });
      },
    }),
    {
      name: "raven-generative-mode",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ textModel, imageModel }) => ({ textModel, imageModel }),
      // Hydrated manually with the preference (see PreferenceSync in AppSidebar), so the server and client
      // first render stay consistent.
      skipHydration: true,
    },
  ),
);

/** The params of the current generative mode, as the fields of a chat request. */
export type GenerativeParam = Pick<ChatRequest, "text_params" | "image_params">;

/**
 * Builds the params of the current mode. The text params are passed in, as they come from the composer; they
 * are dropped in image mode, where the image model takes none.
 */
export function buildGenerativeParam(textParams: TextParams = {}): GenerativeParam {
  const { kind, aspectRatio, imageQuality } = useGenerativeMode.getState();

  if (kind === "text") {
    return { text_params: textParams };
  }

  return { image_params: { aspect_ratio: aspectRatio, quality: imageQuality } };
}
