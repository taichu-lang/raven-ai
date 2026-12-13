"use client";

import { Button, Modal, Skeleton, toast } from "@heroui/react";
import { MAX_ATTACHMENTS, useAttachments } from "base-ui/hooks/useAttachments";
import { useRavenPlatform } from "base-ui/platform";
import { MediaKind, mediaKind } from "hero-next/chat";
import { CheckIcon, FileTextIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { acceptOfKinds, deleteMedia, listMedia, Media, uploadMedia } from "./api";

/** Uploads the picked files to the media library and attaches them to the next message. */
export function useUploadMedia() {
  const t = useTranslations();
  const { baseUrl } = useRavenPlatform();

  return useCallback(
    async (files: FileList | File[]) => {
      const { add, setUploading } = useAttachments.getState();
      const picked = [...files].slice(0, MAX_ATTACHMENTS - useAttachments.getState().attachments.length);
      await Promise.all(
        picked.map(async (file) => {
          setUploading(1);
          try {
            const media = await uploadMedia(baseUrl, file);
            add({ id: media.id, url: media.url, mediaType: media.media_type, name: media.name ?? file.name });
          } catch (err) {
            toast.danger(t("chat.uploadFailed", { name: file.name }), {
              description: err instanceof Error ? err.message : undefined,
            });
          } finally {
            setUploading(-1);
          }
        }),
      );
    },
    [baseUrl, t],
  );
}

/**
 * A hidden file input taking the media of the kinds; the action selector clicks it through the returned id.
 */
export function MediaFileInput({ id, kinds }: { id: string; kinds: readonly MediaKind[] }) {
  const upload = useUploadMedia();

  return (
    <input
      id={id}
      type="file"
      accept={acceptOfKinds(kinds)}
      multiple
      hidden
      onChange={(e) => {
        if (e.target.files) {
          upload(e.target.files);
        }
        // Reset, so picking the same file again still fires onChange.
        e.target.value = "";
      }}
    />
  );
}

/** The thumbnails of the attachments above the composer input. */
export function AttachmentList() {
  const t = useTranslations();
  const attachments = useAttachments((s) => s.attachments);
  const uploading = useAttachments((s) => s.uploading);
  const remove = useAttachments((s) => s.remove);

  if (attachments.length === 0 && uploading === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map((attachment) => (
        <div
          key={attachment.id}
          className={
            mediaKind(attachment.mediaType) === "image"
              ? "group relative size-14 overflow-hidden rounded-xl"
              : "group bg-surface relative flex h-14 w-40 items-center gap-2 rounded-xl px-3"
          }
          title={attachment.name}
        >
          {mediaKind(attachment.mediaType) === "image" ? (
            <>
              {/* Signed media url of an unknown size: next/image adds nothing. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachment.url} alt={attachment.name ?? ""} className="size-full object-cover" />
            </>
          ) : (
            <>
              <FileTextIcon className="text-muted size-5 shrink-0" />
              <span className="min-w-0 flex-1 truncate pe-3 text-xs">{attachment.name}</span>
            </>
          )}
          <button
            type="button"
            aria-label={t("chat.removeAttachment")}
            className="bg-background/80 absolute top-1 right-1 rounded-full p-0.5"
            onClick={() => remove(attachment.id)}
          >
            <XIcon className="size-3" />
          </button>
        </div>
      ))}
      {Array.from({ length: uploading }).map((_, index) => (
        <Skeleton key={index} className="size-14 rounded-xl" />
      ))}
    </div>
  );
}

/**
 * The media library: every image and document the user uploaded or generated, in any conversation. A click
 * attaches the media to the next message; the media can be deleted from the library too. Only the media of the
 * kinds are listed, ex: the images in image mode.
 */
export function MediaLibraryModal({
  isOpen,
  onOpenChange,
  kinds,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  kinds: readonly MediaKind[];
}) {
  const t = useTranslations();
  const { baseUrl } = useRavenPlatform();
  const attachments = useAttachments((s) => s.attachments);
  const { add, remove } = useAttachments.getState();
  const toggle = (media: Media) => {
    if (attachments.some((a) => a.id === media.id)) {
      remove(media.id);
    } else {
      add({ id: media.id, url: media.url, mediaType: media.media_type, name: media.name ?? media.prompt });
    }
  };
  const [items, setItems] = useState<Media[]>([]);
  const [next, setNext] = useState<number | undefined>(undefined);
  // The first page loads as the modal opens, so it starts loading.
  const [loading, setLoading] = useState(true);
  // A string, so a new array of the same kinds does not reload the library.
  const kindFilter = kinds.join(",");

  const loadMore = useCallback(
    async (from: number) => {
      setLoading(true);
      try {
        const page = await listMedia(baseUrl, from, { kinds: kindFilter.split(",") as MediaKind[] });
        setItems((current) => [...current, ...page.items]);
        setNext(page.next);
      } catch (err) {
        toast.danger(t("chat.mediaLibraryFailed"), {
          description: err instanceof Error ? err.message : undefined,
        });
      } finally {
        setLoading(false);
      }
    },
    [baseUrl, t, kindFilter],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    // The state is set in the callbacks only, never while the effect runs.
    let current = true;
    listMedia(baseUrl, 0, { kinds: kindFilter.split(",") as MediaKind[] })
      .then((page) => {
        if (current) {
          setItems(page.items);
          setNext(page.next);
        }
      })
      .catch((err) => {
        toast.danger(t("chat.mediaLibraryFailed"), {
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        if (current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
    };
  }, [isOpen, baseUrl, t, kindFilter]);

  const handleDelete = async (media: Media) => {
    try {
      await deleteMedia(baseUrl, media.id);
      remove(media.id);
      setItems((current) => current.filter((item) => item.id !== media.id));
    } catch (err) {
      toast.danger(t("chat.deleteMediaFailed"), {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="px-safe sm:px-10">
        <Modal.Dialog aria-label={t("chat.mediaLibrary")} className="sm:max-w-3xl">
          <Modal.CloseTrigger className="absolute top-3 right-3 z-10" />
          <Modal.Body className="flex flex-col gap-4">
            <h2 className="text-base font-medium">{t("chat.mediaLibrary")}</h2>
            {items.length === 0 && !loading ? (
              <p className="text-muted py-10 text-center text-sm">{t("chat.mediaLibraryEmpty")}</p>
            ) : (
              <div className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                {items.map((media) => {
                  const attached = attachments.some((a) => a.id === media.id);
                  return (
                    <div key={media.id} className="group relative aspect-square overflow-hidden rounded-xl">
                      <button
                        type="button"
                        className="size-full"
                        title={media.name ?? media.prompt}
                        onClick={() => toggle(media)}
                      >
                        {mediaKind(media.media_type) === "image" ? (
                          <>
                            {/* Signed media url of an unknown size: next/image adds nothing. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={media.url}
                              alt={media.prompt ?? ""}
                              className="size-full object-cover"
                              loading="lazy"
                            />
                          </>
                        ) : (
                          <span className="bg-surface flex size-full flex-col items-center justify-center gap-2 p-3">
                            <FileTextIcon className="text-muted size-8" />
                            <span className="line-clamp-2 text-center text-xs break-all">{media.name}</span>
                          </span>
                        )}
                      </button>
                      {attached && (
                        <span className="bg-accent text-accent-foreground absolute top-1.5 left-1.5 rounded-full p-0.5">
                          <CheckIcon className="size-3.5" />
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={t("chat.deleteMedia")}
                        className="bg-background/80 absolute top-1.5 right-1.5 hidden rounded-full p-1 group-hover:block"
                        onClick={() => handleDelete(media)}
                      >
                        <Trash2Icon className="text-danger size-3.5" />
                      </button>
                    </div>
                  );
                })}
                {loading &&
                  Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={`loading-${index}`} className="aspect-square rounded-xl" />
                  ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              {next !== undefined && (
                <Button size="sm" variant="ghost" isDisabled={loading} onClick={() => loadMore(next)}>
                  {t("chat.loadMore")}
                </Button>
              )}
              <Button size="sm" onClick={() => onOpenChange(false)}>
                {t("chat.done")}
              </Button>
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
