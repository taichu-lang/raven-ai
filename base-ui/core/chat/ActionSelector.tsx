"use client";

import { Button, Dropdown, Label, Tooltip } from "@heroui/react";
import { useLoadSkills } from "base-ui/platform";
import {
  ChatComposeButton,
  IMAGE_ASPECT_RATIOS,
  ImageAspectRatio,
  Skill,
  useChatComposer,
} from "hero-next/chat";
import { DropdownItemEnd } from "hero-next/layout";
import {
  ChevronRightIcon,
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
import { ImageFileInput, MediaLibraryModal } from "./Attachments";

const CREATE_IMAGE = "create-image";
const UPLOAD_IMAGE = "upload-image";
const MEDIA_LIBRARY = "media-library";

/**
 * The actions of the composer: attach images, switch to the image mode, add skills. attachmentsOnly keeps the
 * attach actions, ex: for the reference images of an image edit.
 */
export function ActionSelector({ attachmentsOnly = false }: { attachmentsOnly?: boolean }) {
  const t = useTranslations();
  const { loadSkills, skills: allSkills } = useLoadSkills();
  const skills = attachmentsOnly ? [] : allSkills;
  const { addSkill } = useChatComposer();
  const setMode = useGenerativeMode((s) => s.setMode);
  const fileInputID = useId();
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    loadSkills();
  }, [loadSkills]);

  return (
    <>
      <ImageFileInput id={fileInputID} />
      <MediaLibraryModal isOpen={libraryOpen} onOpenChange={setLibraryOpen} />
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
            <Dropdown.Item id={UPLOAD_IMAGE} textValue={t("chat.uploadImage")}>
              <PaperclipIcon className="text-muted size-4 shrink-0" />
              <Label>{t("chat.uploadImage")}</Label>
            </Dropdown.Item>
            <Dropdown.Item id={MEDIA_LIBRARY} textValue={t("chat.mediaLibrary")}>
              <ImagesIcon className="text-muted size-4 shrink-0" />
              <Label>{t("chat.mediaLibrary")}</Label>
            </Dropdown.Item>
            {!attachmentsOnly && (
              <Dropdown.Item id={CREATE_IMAGE} textValue={t("chat.createImage")}>
                <ImageIcon className="text-muted size-4 shrink-0" />
                <Label>{t("chat.createImage")}</Label>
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

const aspectRatioIcons: Record<ImageAspectRatio, React.ElementType> = {
  "1:1": SquareIcon,
  "3:2": RectangleHorizontalIcon,
  "2:3": RectangleVerticalIcon,
};

const aspectRatioLabels: Record<ImageAspectRatio, string> = {
  "1:1": "chat.aspectSquare",
  "3:2": "chat.aspectLandscape",
  "2:3": "chat.aspectPortrait",
};

/**
 * The foot actions of the image mode: the mode chip, which leaves the mode, and the aspect ratio picker.
 * Renders nothing in chat mode.
 */
export function ImageModeActions() {
  const t = useTranslations();
  const { kind, aspectRatio, setMode, setAspectRatio } = useGenerativeMode();

  if (kind !== "image") {
    return null;
  }

  const RatioIcon = aspectRatioIcons[aspectRatio];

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
              const Icon = aspectRatioIcons[ratio];
              return (
                <DropdownItemEnd key={ratio} id={ratio} textValue={ratio}>
                  <Icon className="text-muted size-4 shrink-0" />
                  <Label>{t(aspectRatioLabels[ratio])}</Label>
                  <span className="text-muted text-xs">{ratio}</span>
                </DropdownItemEnd>
              );
            })}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </>
  );
}
