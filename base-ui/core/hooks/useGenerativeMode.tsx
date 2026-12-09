import { ImageAspectRatio, Skill } from "hero-next/chat";
import { create } from "zustand";
import { ModelKind } from "./useModelCatalog";

/**
 * The generative mode of the composer. While kind is 'image', the image model is the main model: every message
 * creates or edits an image. Chat, the message goes to the chat model, which can still look at the images or
 * create one with the image tool.
 *
 * The kind is not reset after a message is sent, so the user can keep refining the image ("make the sky purple")
 * and leave the mode explicitly to talk about the result. It lives in a global store so that it survives the
 * landing page -> conversation page navigation of the first message.
 */
interface GenerativeModeValue {
  kind: ModelKind;
  aspectRatio: ImageAspectRatio;

  setMode: (kind: ModelKind) => void;
  setAspectRatio: (ratio: ImageAspectRatio) => void;
}

export const useGenerativeMode = create<GenerativeModeValue>((set) => ({
  kind: "text",
  aspectRatio: "1:1",

  setMode: (kind) => {
    set({ kind });
  },

  setAspectRatio: (aspectRatio) => {
    set({ aspectRatio });
  },
}));

interface ChatModelParam {
  skills?: Skill[];
}

interface ImageModelParam {
  aspect_ratio: ImageAspectRatio;
}

export type GenerativeParam = ChatModelParam | ImageModelParam;

// TODO(Leo)
export function buildGenerativeParam(): GenerativeParam {
  const { kind, aspectRatio } = useGenerativeMode.getState();

  if (kind === "text") {
    return {};
  }

  return {
    aspect_ratio: aspectRatio,
  };
}
