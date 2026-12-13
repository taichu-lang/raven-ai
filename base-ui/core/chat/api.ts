import { ApiResponse } from "base-ui/types/api";
import { ConversationView } from "base-ui/types/chat";
import { MediaContent, MediaKind, Message } from "hero-next/chat";

export async function getConversation(
  server: string,
  conversationID: string,
): Promise<ConversationView | null> {
  try {
    const client = await fetch(`${server}/api/v1/conversations/${conversationID}`);
    const response = (await client.json()) as ApiResponse<ConversationView>;
    if (response.code === 0) {
      for (const turn of response.data.turns ?? []) {
        absolutizeMedia(turn.messages, server);
      }
      return response.data;
    }
  } catch {}

  return null;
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
  // Signed url of the content, valid for a limited time; relative to the api server.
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
  server: string,
  file: Blob,
  options: { name?: string; purpose?: "mask" } = {},
): Promise<Media> {
  const form = new FormData();
  form.append("file", file, options.name ?? (file instanceof File ? file.name : "blob"));
  if (options.purpose) {
    // A mask is kept out of the media library listing.
    form.append("purpose", options.purpose);
  }
  const client = await fetch(`${server}/api/v1/media`, { method: "POST", body: form });
  const response = (await client.json()) as ApiResponse<Media>;
  if (response.code !== 0) {
    throw new Error(response.message ?? `upload failed: ${client.status}`);
  }

  return { ...response.data, url: absoluteURL(server, response.data.url) };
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
  server: string,
  from = 0,
  options: { limit?: number; kinds?: readonly MediaKind[] } = {},
): Promise<MediaPage> {
  const params = new URLSearchParams({ limit: String(options.limit ?? 24) });
  if (options.kinds && options.kinds.length > 0) {
    params.set("kind", options.kinds.join(","));
  }
  if (from > 0) {
    params.set("from", String(from));
  }

  const client = await fetch(`${server}/api/v1/media?${params}`);
  const response = (await client.json()) as ApiResponse<MediaPage>;
  if (response.code !== 0) {
    throw new Error(response.message ?? `list media failed: ${client.status}`);
  }

  const items = response.data.items.map((item) => ({ ...item, url: absoluteURL(server, item.url) }));
  return { ...response.data, items };
}

export async function deleteMedia(server: string, id: string): Promise<void> {
  const client = await fetch(`${server}/api/v1/media/${encodeURIComponent(id)}`, { method: "DELETE" });
  const response = (await client.json()) as ApiResponse<unknown>;
  if (response.code !== 0) {
    throw new Error(response.message ?? `delete media failed: ${client.status}`);
  }
}

/**
 * The media urls signed by the server are relative to the api server; a platform whose api lives elsewhere (ex:
 * desktop) loads them from there. Mutates the freshly parsed messages in place.
 */
export function absolutizeMedia<M extends Message>(messages: M[], server: string): M[] {
  if (!server) {
    return messages;
  }

  const absolutize = (media?: MediaContent[]) => {
    for (const item of media ?? []) {
      if (item.url) {
        item.url = absoluteURL(server, item.url);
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

function absoluteURL(server: string, url: string): string {
  return url.startsWith("/") ? `${server}${url}` : url;
}
