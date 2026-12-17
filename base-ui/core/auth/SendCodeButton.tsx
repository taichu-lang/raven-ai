"use client";

import { Button, Spinner } from "@heroui/react";
import { useFetch } from "base-ui/platform";
import { EmptyPayload } from "base-ui/types/api";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const RESEND_COOLDOWN_S = 60;

/** Sends a verification code to the email, then counts down until it can be sent again. */
export function SendCodeButton({ email, onSent }: { email: string; onSent?: () => void }) {
  const t = useTranslations();
  const request = useFetch();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Resend countdown, started whenever a code is issued.
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const sendCode = async () => {
    if (!email || sending || countdown > 0) return;
    setSending(true);
    const result = await request<EmptyPayload>("/api/v1/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    setSending(false);
    if (result.ok) {
      setSent(true);
      setCountdown(RESEND_COOLDOWN_S);
      onSent?.();
    }
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      isDisabled={!email || countdown > 0}
      onPress={() => void sendCode()}
      className={"px-px"}
    >
      {sending ? (
        <Spinner color="current" size="sm" />
      ) : !sent ? (
        t("auth.otpSendCode")
      ) : countdown > 0 ? (
        t("auth.otpResendCountdown", { seconds: countdown })
      ) : (
        t("auth.otpResend")
      )}
    </Button>
  );
}
