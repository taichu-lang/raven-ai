"use client";

import { Dropdown, Label, Skeleton, Switch, Tooltip } from "@heroui/react";
import { useGenerativeMode } from "base-ui/hooks/useGenerativeMode";
import { useModelCatalog } from "base-ui/hooks/useModelCatalog";
import { isSameModel, labNames, modelKey, ModelKind, modelRefOf } from "base-ui/types/models";
import { ChatComposeButton } from "hero-next/chat";
import { DropdownItemEnd } from "hero-next/layout";
import { BoxIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

/**
 * The model preference of the composer: the chat model, or in image mode the image model, which also serves the
 * image tool of chat mode.
 */
export function ModelSelector({ kind = "text" }: { kind?: ModelKind }) {
  const t = useTranslations();
  const mode = useGenerativeMode();
  const model = kind === "image" ? mode.imageModel : mode.textModel;
  const setModel = kind === "image" ? mode.setImageModel : mode.setTextModel;
  const title = kind === "image" ? t("chat.imageModelPreference") : t("chat.modelPreference");
  const { models, groups, providerGroups, loading } = useModelCatalog(kind);
  const selected = models.find((m) => isSameModel(m, model));
  const auto = !selected;

  // The custom provider was deleted or disabled, or no longer serves the model: the server would refuse it, so
  // go back to auto, which is what the selector shows.
  const stale = models.length > 0 && !!model?.provider_id && !selected;
  useEffect(() => {
    if (stale) {
      setModel(null);
    }
  }, [stale, setModel]);

  const menus = [
    ...groups.map(([lab, models]) => ({ key: `lab:${lab}`, label: labNames[lab] ?? lab, models })),
    ...providerGroups.map(({ id, name, models }) => ({ key: `provider:${id}`, label: name, models })),
  ];

  const handleAutoChange = (isSelected: boolean) => {
    setModel(isSelected || !models[0] ? null : modelRefOf(models[0]));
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
            {menus.map(({ key, label, models }) => (
              <Dropdown.SubmenuTrigger key={key}>
                <Dropdown.Item id={key} textValue={label}>
                  <Label>{label}</Label>
                  <ChevronRightIcon className="text-muted ms-auto size-4 shrink-0" />
                </Dropdown.Item>
                <Dropdown.Popover>
                  <Dropdown.Menu
                    selectedKeys={selected ? [modelKey(selected)] : []}
                    selectionMode="single"
                    onSelectionChange={(keys) => {
                      const [key] = keys;
                      const picked = models.find((m) => modelKey(m) === key);
                      if (picked) {
                        setModel(modelRefOf(picked));
                      }
                    }}
                  >
                    {models.map((m) => (
                      <DropdownItemEnd key={modelKey(m)} id={modelKey(m)} textValue={m.name}>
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
