"use client";

import { Button, InputGroup, InputOTP, Label, Link, Spinner, TextField } from "@heroui/react";
import { useAuth, useAuthExt } from "base-ui/hooks/useAuth";
import { useErrorToast } from "base-ui/hooks/useErrorToast";
import { ApiCodeInput, ApiError } from "base-ui/types/api";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SendCodeButton } from "./SendCodeButton";

const OTP_LENGTH = 6;

export function OtpLoginForm() {
  const t = useTranslations();
  const { login } = useAuthExt();
  const toastError = useErrorToast();
  const setMethod = useAuth((s) => s.setMethod);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>("");

  const onSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (code.length !== OTP_LENGTH || pending) return;
    setPending(true);
    try {
      await login({ method: "otp", credential: { code, email } });
    } catch (err) {
      // The api server answers a wrong or expired code as an input error.
      if (err instanceof ApiError && err.code === ApiCodeInput) {
        setError(t("errors.otpIncorrect"));
      } else {
        toastError(err);
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-4">
      <TextField isRequired name="email">
        <Label>{t("auth.emailLabel")}</Label>
        <InputGroup>
          <InputGroup.Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.emailPlaceholder")}
          />
          <InputGroup.Suffix>
            <SendCodeButton email={email} onSent={() => setSent(true)} />
          </InputGroup.Suffix>
        </InputGroup>
      </TextField>

      <div className="flex flex-col gap-2">
        <Label>{t("auth.otpCodeLabel")}</Label>
        <InputOTP
          maxLength={OTP_LENGTH}
          value={code}
          onChange={(v) => {
            setCode(v);
            setError("");
          }}
          isDisabled={!sent}
          className="w-fit"
        >
          <InputOTP.Group>
            {Array.from({ length: OTP_LENGTH / 2 }, (_, i) => (
              <InputOTP.Slot index={i} key={i} className={error ? "ring-danger ring ring-inset" : ""} />
            ))}
          </InputOTP.Group>
          <InputOTP.Separator />
          <InputOTP.Group>
            {Array.from({ length: OTP_LENGTH / 2 }, (_, i) => (
              <InputOTP.Slot
                index={OTP_LENGTH / 2 + i}
                key={OTP_LENGTH / 2 + i}
                className={error ? "ring-danger ring ring-inset" : ""}
              />
            ))}
          </InputOTP.Group>
        </InputOTP>
      </div>

      <Button type="submit" isPending={pending} isDisabled={code.length !== OTP_LENGTH} className="mt-2 w-full">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : null}
            {t("auth.otpSubmit")}
          </>
        )}
      </Button>

      <p className="text-muted text-center text-xs">{t("auth.otpNewAccountNote")}</p>

      <div className="mt-2 text-center">
        <Link className="text-foreground text-sm underline" onPress={() => setMethod("password")}>
          {t("auth.otpBackToPassword")}
        </Link>
      </div>
    </form>
  );
}
