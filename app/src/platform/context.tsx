"use client";

import { invoke } from "@tauri-apps/api/core";
import { RavenPlatformProvider } from "base-ui/platform";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { localSkillsLoader } from "./skills";
import { keychainTokenStore } from "./token";

type AgentEndpoint = { url: string };

type AgentState = { status: "starting" } | { status: "ready"; url: string } | { status: "failed" };

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const [agent, setAgent] = useState<AgentState>({ status: "starting" });

  useEffect(() => {
    // Every request goes to the local agent, which forwards to the server the app was built with (inlined at
    // build time from .env.development / .env.production).
    invoke<AgentEndpoint>("agent_endpoint", { upstream: process.env.NEXT_PUBLIC_SERVER_URL! })
      .then(({ url }) => setAgent({ status: "ready", url }))
      // The rust side logs why the agent failed.
      .catch(() => setAgent({ status: "failed" }));
  }, []);

  if (agent.status === "starting") {
    // The agent starts within a moment: nothing is shown rather than a flashing loader.
    return null;
  }

  if (agent.status === "failed") {
    return (
      <div className="text-danger flex min-h-dvh items-center justify-center p-6 text-sm">
        {t("errors.localAgent")}
      </div>
    );
  }

  return (
    <RavenPlatformProvider
      value={{
        baseUrl: agent.url,
        device: "desktop",
        skillsLoader: localSkillsLoader,
        tokenStore: keychainTokenStore,
        // Dynamic routing does not support in tauri app, as `output` is `export`. Use static routing.
        conversationRouter: (id) => `/chat?id=${id}`,
      }}
    >
      {children}
    </RavenPlatformProvider>
  );
}
