import type { ApiFetch, ApiRequestInit } from "base-ui/platform";
import { EmptyPayload } from "base-ui/types/api";
import { ModelCatalog } from "base-ui/types/models";

export interface ProviderModel {
  id: string;
  alias: string;
}

export interface ProviderProtocol {
  id: string;
  name: string;
  /** The path of an api that has a fixed one; the paths of the others can be set. */
  fixedPath?: string;
}

const interactionsProtocol: ProviderProtocol = {
  id: "interactions",
  name: "Gemini Interactions API",
  fixedPath: "/v1beta/interactions",
};

export const textProtocols: ProviderProtocol[] = [
  { id: "responses", name: "OpenAI Responses API" },
  { id: "messages", name: "Claude Messages API", fixedPath: "/v1/messages" },
  interactionsProtocol,
];

export const imageProtocols: ProviderProtocol[] = [{ id: "images", name: "OpenAI Images API" }, interactionsProtocol];

/** The path is only set for the responses protocol; the default one is used without it. */
export interface TextEndpoint {
  protocol: string;
  path?: string;
}

/** The paths are only set for the images protocol; the default ones are used without them. */
export interface ImageEndpoint {
  protocol: string;
  gen_path?: string;
  edit_path?: string;
}

/** The apis of a provider by kind of models; a kind that is left out is not served. */
export interface ProviderEndpoints {
  text?: TextEndpoint;
  image?: ImageEndpoint;
}

// base_url is the root of the api, and the paths of the endpoints are appended to it.
export interface ModelProvider {
  id: number;
  name: string;
  base_url: string;
  endpoints: ProviderEndpoints;
  api_key_hint: string;
  models: ProviderModel[];
  enabled: boolean;
  created_at: number;
  updated_at: number;
}

export interface ProviderInput {
  name: string;
  base_url: string;
  endpoints: ProviderEndpoints;
  api_key: string;
  models: ProviderModel[];
}

// PATCH only overrides the fields that are present; an omitted api_key keeps the stored one. The endpoints
// are replaced as a whole.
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
