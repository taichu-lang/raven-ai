import type { ApiFetch, ApiResult } from "base-ui/platform";
import { ConversationView } from "base-ui/types/chat";
import { MediaContent, MediaKind, Message } from "hero-next/chat";

export async function getConversation(
  request: ApiFetch,
  conversationID: string,
): Promise<ConversationView | null> {
  const result = await request<ConversationView>(`/api/v1/conversations/${conversationID}`, { silent: true });
  if (!result.ok) {
    return null;
  }

  for (const turn of result.data.turns ?? []) {
    absolutizeMedia(turn.messages, result.url);
  }
  return result.data;
}

/** One media of the user's media library. */
export interface Media {
  id: string;
  // A mask is the region of an image edit; it is never listed in the library.
  source: "uploaded" | "generated" | "mask";
  media_type: string;
  size: number;
  width?: number;
  height?: number;
  // The file name of an uploaded media.
  name?: string;
  prompt?: string;
  origin_conversation_id?: string;
  // Signed url of the content, valid for a limited time; relative to the api server, absolutize by the
  // helpers.
  url: string;
  created_at: number;
}

export interface MediaPage {
  items: Media[];
  // The `from` of the next page; absent at the end.
  next?: number;
}

/**
 * Uploads an image or a document (pdf, markdown) to the media library; the same file uploaded twice returns the
 * same media.
 */
export async function uploadMedia(
  request: ApiFetch,
  file: Blob,
  options: { name?: string; purpose?: "mask" } = {},
): Promise<ApiResult<Media>> {
  const form = new FormData();
  const name = options.name ?? (file instanceof File ? file.name : "blob");
  form.append("file", file, name);
  if (options.purpose) {
    // A mask is kept out of the media library listing.
    form.append("purpose", options.purpose);
  }
  const result = await request<Media>("/api/v1/media", {
    method: "POST",
    body: form,
    // The user does not know of the mask, only of the edit it belongs to.
    ...(options.purpose === "mask"
      ? { errorKey: "chat.imageEdit.failed" }
      : { errorKey: "chat.uploadFailed", errorValues: { name } }),
  });
  if (!result.ok) {
    return result;
  }

  const { data, url } = result;
  return { ...result, data: { ...data, url: absoluteURL(url, data.url) } };
}

// The file picker filter of each kind. Markdown is matched by its extension too, as browsers rarely know its
// media type.
const MEDIA_KIND_ACCEPT: Record<MediaKind, string[]> = {
  image: ["image/png", "image/jpeg", "image/webp"],
  pdf: ["application/pdf"],
  text: ["text/markdown", ".md", ".markdown"],
};

/** The `accept` of a file input taking the kinds. */
export function acceptOfKinds(kinds: readonly MediaKind[]): string {
  return kinds.flatMap((kind) => MEDIA_KIND_ACCEPT[kind]).join(",");
}

/** Lists the media library, newest first; kinds keeps only the media of those kinds, none lists every kind. */
export async function listMedia(
  request: ApiFetch,
  from = 0,
  options: { limit?: number; kinds?: readonly MediaKind[] } = {},
): Promise<ApiResult<MediaPage>> {
  const params = new URLSearchParams({ limit: String(options.limit ?? 24) });
  if (options.kinds && options.kinds.length > 0) {
    params.set("kind", options.kinds.join(","));
  }
  if (from > 0) {
    params.set("from", String(from));
  }

  const result = await request<MediaPage>(`/api/v1/media?${params}`, { errorKey: "chat.mediaLibraryFailed" });
  if (!result.ok) {
    return result;
  }

  const { data, url } = result;
  const items = data.items.map((item) => ({ ...item, url: absoluteURL(url, item.url) }));
  return { ...result, data: { ...data, items } };
}

export function deleteMedia(request: ApiFetch, id: string) {
  return request<unknown>(`/api/v1/media/${encodeURIComponent(id)}`, {
    method: "DELETE",
    errorKey: "chat.deleteMediaFailed",
  });
}

/**
 * The media urls signed by the server are relative to the api server; a platform whose api lives elsewhere (ex:
 * desktop) loads them from there. `base` is the api server's origin or the url of one of its responses. Mutates
 * the freshly parsed messages in place.
 */
export function absolutizeMedia<M extends Message>(messages: M[], base: string): M[] {
  if (!base) {
    return messages;
  }

  const absolutize = (media?: MediaContent[]) => {
    for (const item of media ?? []) {
      if (item.url) {
        item.url = absoluteURL(base, item.url);
      }
    }
  };

  for (const message of messages) {
    for (const content of message.contents) {
      if (content.type === "media") {
        absolutize([content]);
      } else if (content.type === "tool_result" || content.type === "tool_call") {
        absolutize(content.media);
      }
    }
  }

  return messages;
}

// `base` is the origin of the api server, or the url of a response of it; empty keeps the url relative.
function absoluteURL(base: string, url: string): string {
  return base && url.startsWith("/") ? new URL(url, base).href : url;
}
