"use client";

import { Dropdown, Label, Skeleton, Switch, Tooltip } from "@heroui/react";
import { ModelKind, useModelCatalog } from "base-ui/hooks/useModelCatalog";
import { usePreference } from "base-ui/hooks/usePreference";
import { ChatComposeButton } from "hero-next/chat";
import { DropdownItemEnd } from "hero-next/layout";
import { BoxIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * The model preference of the composer: the chat model, or in image mode the image model, which also serves the
 * image tool of chat mode.
 */
export function ModelSelector({ kind = "text" }: { kind?: ModelKind }) {
  const t = useTranslations();
  const preference = usePreference();
  const model = kind === "image" ? preference.imageModel : preference.model;
  const setModel = kind === "image" ? preference.setImageModel : preference.setModel;
  const title = kind === "image" ? t("chat.imageModelPreference") : t("chat.modelPreference");
  const { models, groups, loading } = useModelCatalog(kind);
  const selected = models.find((m) => m.id === model);
  const auto = !selected;

  const handleAutoChange = (isSelected: boolean) => {
    setModel(isSelected ? null : (models[0]?.id ?? null));
  };

  return (
    <Dropdown>
      <Tooltip>
        <Tooltip.Trigger>
          <ChatComposeButton aria-label={title}>
            <BoxIcon className="text-muted size-5" />
          </ChatComposeButton>
        </Tooltip.Trigger>
        <Tooltip.Content>{auto ? title : selected.name}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover placement="top right" className="w-64">
        <div className="mx-3 mt-3 mb-1 flex items-center justify-between text-sm font-medium">
          {title}
          <Switch size="sm" isDisabled={loading} isSelected={auto} onChange={handleAutoChange}>
            <Switch.Content className="text-muted text-xs">
              {t("chat.modelAuto")}
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>
        {loading ? (
          <div className="space-y-2 p-3 pt-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-4 rounded" />
            ))}
          </div>
        ) : (
          <Dropdown.Menu>
            {groups.map(([family, models]) => (
              <Dropdown.SubmenuTrigger key={family}>
                <Dropdown.Item id={family} textValue={family}>
                  <Label>{family}</Label>
                  <ChevronRightIcon className="text-muted ms-auto size-4 shrink-0" />
                </Dropdown.Item>
                <Dropdown.Popover>
                  <Dropdown.Menu
                    selectedKeys={selected ? [selected.id] : []}
                    selectionMode="single"
                    onSelectionChange={(keys) => {
                      const [key] = keys;
                      if (key) {
                        setModel(key as string);
                      }
                    }}
                  >
                    {models.map((m) => (
                      <DropdownItemEnd key={m.id} id={m.id} textValue={m.name}>
                        <Label>{m.name}</Label>
                      </DropdownItemEnd>
                    ))}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown.SubmenuTrigger>
            ))}
          </Dropdown.Menu>
        )}
      </Dropdown.Popover>
    </Dropdown>
  );
}
