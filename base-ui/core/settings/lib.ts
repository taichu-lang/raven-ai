import type { ApiFetch, ApiRequestInit } from "base-ui/platform";
import { EmptyPayload } from "base-ui/types/api";
import { ModelCatalog } from "base-ui/types/models";

export interface ProviderModel {
  id: string;
  alias: string;
}

// protocol and chat_url serve the text models, the image urls the image models; the endpoints of a kind the
// provider does not serve are empty.
export interface ModelProvider {
  id: number;
  name: string;
  protocol: string;
  chat_url: string;
  image_gen_url: string;
  image_edit_url: string;
  api_key_hint: string;
  models: ProviderModel[];
  enabled: boolean;
  created_at: number;
  updated_at: number;
}

export interface ProviderInput {
  name: string;
  protocol: string;
  chat_url: string;
  image_gen_url: string;
  image_edit_url: string;
  api_key: string;
  models: ProviderModel[];
}

// PATCH only overrides the fields that are present; an omitted api_key keeps the stored one. An empty url
// clears it.
export type ProviderPatch = Partial<Omit<ProviderInput, "api_key">> & {
  api_key?: string;
  enabled?: boolean;
};

// The requests below show their own error, the caller only checks `ok`; see `useFetch`.

export function getProviders(request: ApiFetch, options?: Pick<ApiRequestInit, "signal" | "silent">) {
  return request<ModelProvider[]>("/api/v1/model-providers", {
    errorKey: "settings.providers.listFailed",
    ...options,
  });
}

export function getProvider(request: ApiFetch, id: number, signal?: AbortSignal) {
  return request<ModelProvider>(`/api/v1/model-providers/${id}`, {
    errorKey: "settings.providers.loadFailed",
    signal,
  });
}

export function updateProvider(request: ApiFetch, id: number, patch: ProviderPatch, signal?: AbortSignal) {
  return request<ModelProvider>(`/api/v1/model-providers/${id}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patch),
    errorKey: "settings.providers.updateFailed",
    signal,
  });
}

export function deleteProvider(request: ApiFetch, id: number, signal?: AbortSignal) {
  return request<EmptyPayload>(`/api/v1/model-providers/${id}`, {
    method: "DELETE",
    errorKey: "settings.providers.deleteFailed",
    signal,
  });
}

export function createProvider(request: ApiFetch, provider: ProviderInput, signal?: AbortSignal) {
  return request<EmptyPayload>("/api/v1/model-providers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(provider),
    errorKey: "settings.providers.createFailed",
    signal,
  });
}

/** The models a custom provider may serve. */
export function getCatalogs(request: ApiFetch, signal?: AbortSignal) {
  return request<ModelCatalog[]>("/api/v1/catalogs", { errorKey: "settings.providers.modelsFailed", signal });
}
