"use client";

import { Tabs } from "@heroui/react";
import { MCPPageContent } from "base-ui/mcp/MCPPageContent";
import { useRavenPlatform } from "base-ui/platform";
import { useTranslations } from "next-intl";
import { SkillsPageContent } from "../skills/SkillsPageContent";

export function ExtensionsPageContent() {
  const t = useTranslations();
  const { device } = useRavenPlatform();

  // The local agent of the desktop has no MCP servers yet.
  if (device === "desktop") {
    return (
      <div className="pb-safe p-3 md:p-6">
        <h1 className="mb-6 text-2xl font-medium">{t("skills.title")}</h1>
        <SkillsPageContent />
      </div>
    );
  }

  return (
    <Tabs className="pb-safe py-3 md:py-6">
      <Tabs.ListContainer className="mx-3 w-fit md:mx-6">
        <Tabs.List aria-label={t("sidebar.extensions")}>
          <Tabs.Tab id="skills">
            {t("skills.title")}
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="mcp">
            MCP
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel className="p-3 md:p-6" id="skills">
        <SkillsPageContent />
      </Tabs.Panel>
      <Tabs.Panel id="mcp">
        <MCPPageContent />
      </Tabs.Panel>
    </Tabs>
  );
}
