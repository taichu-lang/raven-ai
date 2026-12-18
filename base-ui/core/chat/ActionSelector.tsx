"use client";

import { Button, Dropdown, Label, Tooltip } from "@heroui/react";
import { useLoadSkills } from "base-ui/platform";
import { ModelKind } from "base-ui/types/models";
import {
  ChatComposeButton,
  IMAGE_ASPECT_RATIOS,
  ImageAspectRatio,
  ImageQuality,
  MediaKind,
  Skill,
  useChatComposer,
} from "hero-next/chat";
import { DropdownItemEnd } from "hero-next/layout";
import {
  ChevronRightIcon,
  CircleGaugeIcon,
  HammerIcon,
  ImageIcon,
  ImagesIcon,
  PaperclipIcon,
  PlusIcon,
  RectangleHorizontalIcon,
  RectangleVerticalIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useGenerativeMode } from "../hooks/useGenerativeMode";
import { useModelCatalog } from "../hooks/useModelCatalog";
import { MediaFileInput, MediaLibraryModal } from "./Attachments";

// The media each kind of model takes. The image model takes images only.
const MEDIA_KINDS: Record<ModelKind, readonly MediaKind[]> = {
  text: ["image", "pdf", "text"],
  image: ["image"],
};

const CREATE_IMAGE = "create-image";
const UPLOAD_IMAGE = "upload-image";
const MEDIA_LIBRARY = "media-library";

/**
 * The actions of the composer for the kind of model the message runs. Text: attach images and documents,
 * switch to the image mode, add skills. Image (the image mode, or an image edit whatever the mode): attach
 * images only, as the image model takes no documents and no skills.
 */
export function ActionSelector({ kind }: { kind: ModelKind }) {
  const t = useTranslations();
  const { loadSkills, skills: allSkills } = useLoadSkills();
  const imageModel = kind === "image";
  const skills = imageModel ? [] : allSkills;
  const { addSkill } = useChatComposer();
  const setMode = useGenerativeMode((s) => s.setMode);
  // The image mode needs an image model, so it cannot be entered until one is known to be available.
  const { models: imageModels, loading: loadingModels } = useModelCatalog("image");
  const hasImageModel = imageModels.length > 0;
  const uploadLabel = imageModel ? t("chat.uploadImage") : t("chat.uploadFile");
  const fileInputID = useId();
  const [libraryOpen, setLibraryOpen] = useState(false);

  // The image model takes no skills, so they are loaded for the text kind only.
  useEffect(() => {
    if (!imageModel) {
      loadSkills();
    }
  }, [loadSkills, imageModel]);

  return (
    <>
      <MediaFileInput id={fileInputID} kinds={MEDIA_KINDS[kind]} />
      <MediaLibraryModal isOpen={libraryOpen} onOpenChange={setLibraryOpen} kinds={MEDIA_KINDS[kind]} />
      <Dropdown>
        <ChatComposeButton>
          <PlusIcon className="text-muted size-5" />
        </ChatComposeButton>
        <Dropdown.Popover placement="top left">
          <Dropdown.Menu
            onAction={(key) => {
              if (key === CREATE_IMAGE) {
                setMode("image");
              } else if (key === UPLOAD_IMAGE) {
                document.getElementById(fileInputID)?.click();
              } else if (key === MEDIA_LIBRARY) {
                setLibraryOpen(true);
              }
            }}
          >
            <Dropdown.Item id={UPLOAD_IMAGE} textValue={uploadLabel}>
              <PaperclipIcon className="text-muted size-4 shrink-0" />
              <Label>{uploadLabel}</Label>
            </Dropdown.Item>
            <Dropdown.Item id={MEDIA_LIBRARY} textValue={t("chat.mediaLibrary")}>
              <ImagesIcon className="text-muted size-4 shrink-0" />
              <Label>{t("chat.mediaLibrary")}</Label>
            </Dropdown.Item>
            {!imageModel && (
              <Dropdown.Item id={CREATE_IMAGE} textValue={t("chat.createImage")} isDisabled={!hasImageModel}>
                <ImageIcon className="text-muted size-4 shrink-0" />
                <Label>{t("chat.createImage")}</Label>
                {!hasImageModel && !loadingModels && (
                  <span className="text-muted text-xs">{t("chat.noImageModel")}</span>
                )}
              </Dropdown.Item>
            )}
            {skills.length > 0 && (
              <Dropdown.SubmenuTrigger>
                <Dropdown.Item id="skills" textValue={t("chat.skills")}>
                  <HammerIcon className="text-muted size-4 shrink-0" />
                  <Label>{t("chat.skills")}</Label>
                  <Dropdown.SubmenuIndicator>
                    <ChevronRightIcon className="text-muted size-4" />
                  </Dropdown.SubmenuIndicator>
                </Dropdown.Item>
                <Dropdown.Popover>
                  <Dropdown.Menu onAction={(_, v) => addSkill(v as Skill)}>
                    {skills.map((skill) => (
                      <Dropdown.Item key={skill.name} id={skill.name} textValue={skill.name} value={skill}>
                        <Label>{skill.name}</Label>
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown.SubmenuTrigger>
            )}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </>
  );
}

const ASPECT_RATIO_ICONS: Record<ImageAspectRatio, React.ElementType> = {
  "1:1": SquareIcon,
  "4:3": RectangleHorizontalIcon,
  "3:2": RectangleHorizontalIcon,
  "16:9": RectangleHorizontalIcon,
  "3:4": RectangleVerticalIcon,
  "2:3": RectangleVerticalIcon,
  "9:16": RectangleVerticalIcon,
};

const ASPECT_RATIO_LABELS: Record<ImageAspectRatio, string> = {
  "1:1": "chat.aspectSquare",
  "4:3": "chat.aspectLandscape",
  "3:2": "chat.aspectLandscape",
  "16:9": "chat.aspectLandscape",
  "3:4": "chat.aspectPortrait",
  "2:3": "chat.aspectPortrait",
  "9:16": "chat.aspectPortrait",
};

/** Picks the aspect ratio of the generated images. */
export function AspectRatioSelector() {
  const t = useTranslations();
  const aspectRatio = useGenerativeMode((s) => s.aspectRatio);
  const setAspectRatio = useGenerativeMode((s) => s.setAspectRatio);
  const RatioIcon = ASPECT_RATIO_ICONS[aspectRatio];

  return (
    <Dropdown>
      <Button size="sm" variant="ghost" aria-label={t("chat.aspectRatio")} className="text-muted gap-1.5">
        <RatioIcon className="size-4" />
        {aspectRatio}
      </Button>
      <Dropdown.Popover placement="top left" className="w-44 min-w-0 md:min-w-0">
        <Dropdown.Menu
          aria-label={t("chat.aspectRatio")}
          selectionMode="single"
          selectedKeys={[aspectRatio]}
          onSelectionChange={(keys) => {
            const [key] = keys;
            if (key) {
              setAspectRatio(key as ImageAspectRatio);
            }
          }}
        >
          {IMAGE_ASPECT_RATIOS.map((ratio) => {
            const Icon = ASPECT_RATIO_ICONS[ratio];
            return (
              <DropdownItemEnd key={ratio} id={ratio} textValue={ratio}>
                <Icon className="text-muted size-4 shrink-0" />
                <Label>{t(ASPECT_RATIO_LABELS[ratio])}</Label>
                <span className="text-muted text-xs">{ratio}</span>
              </DropdownItemEnd>
            );
          })}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

const IMAGE_QUALITIES: { id: ImageQuality; label: string; hint: string }[] = [
  { id: "low", label: "chat.qualityLow", hint: "chat.qualityLowHint" },
  { id: "medium", label: "chat.qualityMedium", hint: "chat.qualityMediumHint" },
  { id: "high", label: "chat.qualityHigh", hint: "chat.qualityHighHint" },
];

/** Picks the quality of the generated images, which also decides how long they take. */
export function ImageQualitySelector() {
  const t = useTranslations();
  const imageQuality = useGenerativeMode((s) => s.imageQuality);
  const setImageQuality = useGenerativeMode((s) => s.setImageQuality);
  const selected = IMAGE_QUALITIES.find(({ id }) => id === imageQuality) ?? IMAGE_QUALITIES[0];

  return (
    <Dropdown>
      <Button size="sm" variant="ghost" aria-label={t("chat.imageQuality")} className="text-muted gap-1.5">
        <CircleGaugeIcon className="size-4" />
        {t(selected.label)}
      </Button>
      <Dropdown.Popover placement="top left" className="w-44 min-w-0 md:min-w-0">
        <Dropdown.Menu
          aria-label={t("chat.imageQuality")}
          selectionMode="single"
          selectedKeys={[imageQuality]}
          onSelectionChange={(keys) => {
            const [key] = keys;
            if (key) {
              setImageQuality(key as ImageQuality);
            }
          }}
        >
          {IMAGE_QUALITIES.map(({ id, label, hint }) => (
            <DropdownItemEnd key={id} id={id} textValue={t(label)}>
              <Label>{t(label)}</Label>
              <span className="text-muted text-xs">{t(hint)}</span>
            </DropdownItemEnd>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/**
 * The foot actions of the image mode: the mode chip, which leaves the mode, and the aspect ratio and quality
 * pickers. Renders nothing in chat mode.
 */
export function ImageModeActions() {
  const t = useTranslations();
  const kind = useGenerativeMode((s) => s.kind);
  const setMode = useGenerativeMode((s) => s.setMode);

  if (kind !== "image") {
    return null;
  }

  return (
    <>
      <Tooltip>
        <Tooltip.Trigger>
          <Button
            size="sm"
            aria-label={t("chat.exitImageMode")}
            onClick={() => setMode("text")}
            variant="secondary"
            className="gap-1.5"
          >
            <ImageIcon className="size-4" />
            {t("chat.imageMode")}
            <XIcon className="size-3.5" />
          </Button>
        </Tooltip.Trigger>
        <Tooltip.Content>{t("chat.exitImageMode")}</Tooltip.Content>
      </Tooltip>
      <AspectRatioSelector />
      <ImageQualitySelector />
    </>
  );
}
