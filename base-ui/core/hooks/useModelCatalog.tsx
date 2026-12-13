"use client";

import { useFetch } from "base-ui/platform";
import { ModelCatalog, groupModelsByFamily, groupModelsByLab } from "base-ui/types/models";
import { useEffect, useMemo, useState } from "react";

/** The kind of models: chat models write text, image models create images. */
export type ModelKind = "text" | "image";

export function isImageModel(model: ModelCatalog): boolean {
  return model.modalities?.output?.includes("image") ?? false;
}

export function useModelCatalog(kind: ModelKind = "text") {
  const request = useFetch();
  const [models, setModels] = useState<ModelCatalog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const client = await request("/api/v1/models", {
          signal: controller.signal,
        });
        // A rejected token (ex: revoked) is answered with a 401 error object, not a model list.
        if (!client.ok) {
          setModels([]);
          return;
        }
        const response = (await client.json()) as ModelCatalog[];
        setModels(response);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setModels([]);
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [request]);

  const filtered = useMemo(() => models.filter((m) => isImageModel(m) === (kind === "image")), [models, kind]);
  const groups = useMemo(() => groupModelsByFamily(filtered), [filtered]);
  const labGroup = useMemo(() => groupModelsByLab(filtered), [filtered]);

  return { models: filtered, groups, labGroup, loading };
}
