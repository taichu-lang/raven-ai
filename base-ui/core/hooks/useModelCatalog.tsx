"use client";

import { useFetch } from "base-ui/platform";
import { groupModelsByLab, ModelCatalog, modelKind, ModelKind } from "base-ui/types/models";
import { useEffect, useMemo, useState } from "react";
import { getProviders } from "../settings/lib";
import { useAuth } from "./useAuth";

/** The models served by one custom provider of the user. */
export interface ProviderGroup {
  id: number;
  name: string;
  models: ModelCatalog[];
}

/**
 * The list to load: `models` are the models the user can use (builtin and of the custom providers), `catalogs`
 * are all the models supported by the system.
 */
export type ModelSource = "models" | "catalogs";

export function useModelCatalog(kind: ModelKind = "text", source: ModelSource = "models") {
  const request = useFetch();
  const [models, setModels] = useState<ModelCatalog[]>([]);
  const [providerNames, setProviderNames] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      return;
    }

    const controller = new AbortController();
    const load = async () => {
      // Silent, as the list loads in the background: the selector is just empty on a failure.
      const options = { signal: controller.signal, silent: true };
      const result = await request<ModelCatalog[]>(`/api/v1/${source}`, options);
      if (controller.signal.aborted) {
        return;
      }
      const models = result.ok ? result.data : [];
      setModels(models);

      // The list only carries the ids of the custom providers. Without the names the models are still usable,
      // so a failure does not drop the list.
      if (models.some((m) => m.provider_id)) {
        const providers = await getProviders(request, options);
        if (controller.signal.aborted) {
          return;
        }
        if (providers.ok) {
          setProviderNames(new Map(providers.data.map((p) => [p.id, p.name])));
        }
      }
      setLoading(false);
    };
    load();
    return () => controller.abort();
  }, [user, request, source]);

  const filtered = useMemo(() => models.filter((m) => modelKind(m) === kind), [models, kind]);
  const groups = useMemo(() => groupModelsByLab(filtered.filter((m) => !m.provider_id)), [filtered]);
  const providerGroups = useMemo(() => {
    const byId = new Map<number, ProviderGroup>();
    for (const m of filtered) {
      if (!m.provider_id) {
        continue;
      }
      const name = providerNames.get(m.provider_id) ?? `#${m.provider_id}`;
      const group = byId.get(m.provider_id) ?? { id: m.provider_id, name, models: [] };
      group.models.push(m);
      byId.set(m.provider_id, group);
    }
    return [...byId.values()];
  }, [filtered, providerNames]);
  const labGroup = useMemo(() => groupModelsByLab(filtered), [filtered]);

  return { models: filtered, groups, providerGroups, labGroup, loading };
}
