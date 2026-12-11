"use client";

import { Button, Modal, Skeleton, toast } from "@heroui/react";
import { MAX_ATTACHMENTS, useAttachments } from "base-ui/hooks/useAttachments";
import { useRavenPlatform } from "base-ui/platform";
import { CheckIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { deleteMedia, listMedia, Media, uploadMedia } from "./api";

const ACCEPTED_TYPES = "image/png,image/jpeg,image/webp";

/** Uploads the picked files to the media library and attaches them to the next message. */
export function useUploadImages() {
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
            add({ id: media.id, url: media.url, name: file.name });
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

/** A hidden file input; the action selector clicks it through the returned id. */
export function ImageFileInput({ id }: { id: string }) {
  const upload = useUploadImages();

  return (
    <input
      id={id}
      type="file"
      accept={ACCEPTED_TYPES}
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
        <div key={attachment.id} className="group relative size-14 overflow-hidden rounded-xl">
          {/* Signed media url of an unknown size: next/image adds nothing. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={attachment.url} alt={attachment.name ?? ""} className="size-full object-cover" />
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
 * The media library: every image the user uploaded or generated, in any conversation. A click attaches the
 * image to the next message; the images can be deleted from the library too.
 */
export function MediaLibraryModal({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const { baseUrl } = useRavenPlatform();
  const attachments = useAttachments((s) => s.attachments);
  const { add, remove } = useAttachments.getState();
  const toggle = (media: Media) => {
    if (attachments.some((a) => a.id === media.id)) {
      remove(media.id);
    } else {
      add({ id: media.id, url: media.url, name: media.prompt });
    }
  };
  const [items, setItems] = useState<Media[]>([]);
  const [next, setNext] = useState<number | undefined>(undefined);
  // The first page loads as the modal opens, so it starts loading.
  const [loading, setLoading] = useState(true);

  const loadMore = useCallback(
    async (from: number) => {
      setLoading(true);
      try {
        const page = await listMedia(baseUrl, from);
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
    [baseUrl, t],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    // The state is set in the callbacks only, never while the effect runs.
    let current = true;
    listMedia(baseUrl, 0)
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
  }, [isOpen, baseUrl, t]);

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
                        title={media.prompt}
                        onClick={() => toggle(media)}
                      >
                        {/* Signed media url of an unknown size: next/image adds nothing. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={media.url}
                          alt={media.prompt ?? ""}
                          className="size-full object-cover"
                          loading="lazy"
                        />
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
