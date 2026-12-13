import { ApiResponse, EmptyPayload } from "base-ui/types/api";

export interface ProviderModel {
  id: string;
  alias: string;
}

export interface ModelProvider {
  id: number;
  name: string;
  protocol: string;
  base_url: string;
  api_key_hint: string;
  models: ProviderModel[];
  enabled: boolean;
  created_at: number;
  updated_at: number;
}

export interface ProviderInput {
  name: string;
  protocol: string;
  base_url: string;
  api_key: string;
  models: ProviderModel[];
}

// PATCH only overrides the fields that are present; an omitted api_key keeps the stored one.
export type ProviderPatch = Partial<Omit<ProviderInput, "api_key">> & {
  api_key?: string;
  enabled?: boolean;
};

// Returns null on a network failure, otherwise the backend response. The caller inspects `code` to know the
// outcome.
export async function getProviders(
  server: string,
  token: string | null,
  signal?: AbortSignal,
): Promise<ApiResponse<ModelProvider[]> | null> {
  try {
    const client = await fetch(`${server}/api/v1/model-providers`, {
      method: "GET",
      signal,
    });
    if (!client.ok) {
      return null;
    }
    return (await client.json()) as ApiResponse<ModelProvider[]>;
  } catch {
    return null;
  }
}

export async function getProvider(
  server: string,
  id: number,
  token: string | null,
  signal?: AbortSignal,
): Promise<ApiResponse<ModelProvider> | null> {
  try {
    const client = await fetch(`${server}/api/v1/model-providers/${id}`, {
      method: "GET",
      signal,
    });
    if (!client.ok) {
      return null;
    }
    return (await client.json()) as ApiResponse<ModelProvider>;
  } catch {
    return null;
  }
}

export async function updateProvider(
  server: string,
  id: number,
  patch: ProviderPatch,
  signal?: AbortSignal,
): Promise<ApiResponse<ModelProvider> | null> {
  try {
    const client = await fetch(`${server}/api/v1/model-providers/${id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(patch),
      signal,
    });
    // 400/409 still carry a useful `message`; only a non-JSON body means the request failed outright.
    return (await client.json()) as ApiResponse<ModelProvider>;
  } catch {
    return null;
  }
}

export async function deleteProvider(
  server: string,
  id: number,
  signal?: AbortSignal,
): Promise<ApiResponse<EmptyPayload> | null> {
  try {
    const client = await fetch(`${server}/api/v1/model-providers/${id}`, {
      method: "DELETE",
      signal,
    });
    return (await client.json()) as ApiResponse<EmptyPayload>;
  } catch {
    return null;
  }
}

export async function createProvider(
  server: string,
  provider: ProviderInput,
  signal?: AbortSignal,
): Promise<ApiResponse<EmptyPayload> | null> {
  try {
    const client = await fetch(`${server}/api/v1/model-providers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(provider),
      signal,
    });
    // 400/409 still carry a useful `message`; only a non-JSON body means the request failed outright.
    return (await client.json()) as ApiResponse<EmptyPayload>;
  } catch {
    return null;
  }
}
