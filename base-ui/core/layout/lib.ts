import { ApiFetch } from "base-ui/platform";
import { Conversation } from "base-ui/types/chat";

export async function getConversations(
  request: ApiFetch,
  from: number,
  limit: number,
  signal?: AbortSignal,
): Promise<Conversation[]> {
  const params = new URLSearchParams();
  params.set("from", from.toString());
  params.set("limit", limit.toString());
  const result = await request<Conversation[]>(`/api/v1/conversations?${params}`, { signal, silent: true });
  return result.ok ? result.data : [];
}
