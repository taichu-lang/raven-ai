"use client";

import { useFetch } from "base-ui/platform";
import type { Skill } from "hero-next/chat";
import { useEffect, useState } from "react";

/** Fetch usable skills each time the text menu opens. Desktop skips pending downloads. */
export function useChatSkills(enabled: boolean) {
  const request = useFetch();
  const [skills, setSkills] = useState<Skill[]>([]);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    const { signal } = controller;
    void request<Skill[]>("/api/v1/skills/installed/compatible", {
      signal,
      errorKey: "skills.listFailed",
    }).then((result) => {
      if (!signal.aborted && result.ok) setSkills(result.data);
    });
    return () => {
      controller.abort();
      setSkills([]);
    };
  }, [enabled, request]);

  return skills;
}
