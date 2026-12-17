"use client";

import { toast } from "@heroui/react";
import {
  ApiCodeAuthAbsent,
  ApiCodeConflict,
  ApiCodeCredential,
  ApiCodeInput,
  ApiCodeNetwork,
  ApiCodeNotFound,
  ApiCodeResourceUnavailable,
  ApiCodeSystem,
  ApiCodeTooManyRequest,
  ApiCodeUnauthorized,
  ApiCodeUserAbsent,
  ApiError,
} from "base-ui/types/api";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

const errorKeys: Record<number, string> = {
  [ApiCodeNetwork]: "errors.network",
  [ApiCodeUnauthorized]: "errors.unauthorized",
  [ApiCodeInput]: "errors.input",
  [ApiCodeResourceUnavailable]: "errors.resourceUnavailable",
  [ApiCodeUserAbsent]: "errors.userAbsent",
  [ApiCodeCredential]: "errors.credential",
  [ApiCodeTooManyRequest]: "errors.tooManyRequest",
  [ApiCodeAuthAbsent]: "errors.authAbsent",
  [ApiCodeConflict]: "errors.conflict",
  [ApiCodeNotFound]: "errors.notFound",
  [ApiCodeSystem]: "errors.system",
};

/**
 * Shows a failed request: the reason comes from the code of the ApiError, never from the message of the api
 * server. `title` tells what failed (ex: "Failed to delete provider"); without it only the reason is shown.
 */
export function useErrorToast() {
  const t = useTranslations();

  return useCallback(
    (err: unknown, title?: string) => {
      const key = err instanceof ApiError ? errorKeys[err.code] : undefined;
      const reason = t(key ?? "errors.unknown");
      if (title) {
        toast.danger(title, { description: reason });
      } else {
        toast.danger(reason);
      }
    },
    [t],
  );
}
