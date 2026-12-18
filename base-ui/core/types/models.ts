export type ModelLab =
  "deepseek" | "z-ai" | "moonshotai" | "qwen" | "tencent" | "anthropic" | "openai" | "google";

export const labNames: Record<ModelLab, string> = {
  anthropic: "Anthropic",
  "z-ai": "Z.ai",
  moonshotai: "Moonshot",
  qwen: "Qwen",
  tencent: "Tencent",
  openai: "OpenAI",
  google: "Google",
  deepseek: "DeepSeek",
} as const;

export interface ReasoningOption {
  type: string;
  values: string[];
}

export interface Modalities {
  input: string[];
  output: string[];
}

export interface ModelLimit {
  context: number;
  input: number;
  output: number;
}

export interface ModelCost {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
}

export interface ModelCatalog {
  id: string;
  name: string;
  description: string;
  family: string;
  reasoning: boolean;
  reasoning_options: ReasoningOption[];
  tool_call: boolean;
  structured_output: boolean;
  modalities: Modalities;
  limit: ModelLimit;
  cost: ModelCost;
  protocols: string[];
  lab: ModelLab;
  // Set when the model is served by a custom provider of the user. The same model id may be listed twice, by
  // the platform and by a custom provider.
  provider_id?: number;
}

/** A reference to a model; provider_id is set when it is served by a custom provider of the user. */
export interface ModelRef {
  model: string;
  provider_id?: number;
}

export function modelRefOf(model: ModelCatalog): ModelRef {
  return model.provider_id ? { model: model.id, provider_id: model.provider_id } : { model: model.id };
}

/** The unique key of a model in the list, as the id alone is not. */
export function modelKey(model: ModelCatalog): string {
  return `${model.provider_id ?? 0}:${model.id}`;
}

export function isSameModel(model: ModelCatalog, ref: ModelRef | null): boolean {
  return ref !== null && model.id === ref.model && (model.provider_id ?? 0) === (ref.provider_id ?? 0);
}

/**
 * The kind of models: chat models write text, image models create images.
 * Extend the union when new kinds are added.
 */
export type ModelKind = "text" | "image";

/** Derives the kind of a model from its output modalities. */
export function modelKind(model: ModelCatalog): ModelKind {
  return model.modalities?.output?.includes("image") ? "image" : "text";
}

export function groupModelsByFamily(models: ModelCatalog[]): [string, ModelCatalog[]][] {
  const groups = new Map<string, ModelCatalog[]>();
  for (const m of models) {
    groups.set(m.family, [...(groups.get(m.family) ?? []), m]);
  }
  return [...groups];
}

export function groupModelsByLab(models: ModelCatalog[]): [ModelLab, ModelCatalog[]][] {
  const groups = new Map<ModelLab, ModelCatalog[]>();
  for (const m of models) {
    groups.set(m.lab, [...(groups.get(m.lab) ?? []), m]);
  }
  return [...groups];
}
