"use client";

import { FieldError, Form, InputGroup, Label, Link, Modal, TextField, toast } from "@heroui/react";
import { useErrorToast } from "base-ui/hooks/useErrorToast";
import { useFetch } from "base-ui/platform";
import { ApiCodeCredential } from "base-ui/types/api";
import { Button } from "hero-next/ui/Button";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SendCodeButton } from "../auth/SendCodeButton";
import { saveCredential } from "./lib";

// Keep them in step with the api server, which counts the bytes.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

function isPasswordLengthValid(password: string) {
  const length = new TextEncoder().encode(password).length;
  return length >= MIN_PASSWORD_LENGTH && length <= MAX_PASSWORD_LENGTH;
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  error?: string;
}) {
  const t = useTranslations();
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      isRequired
      type={visible ? "text" : "password"}
      autoComplete={autoComplete}
      value={value}
      onChange={onChange}
      isInvalid={error ? true : undefined}
    >
      <Label>{label}</Label>
      <InputGroup>
        <InputGroup.Input />
        <InputGroup.Suffix className="pe-0">
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
            onPress={() => setVisible(!visible)}
          >
            {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </Button>
        </InputGroup.Suffix>
      </InputGroup>
      <FieldError>{({ validationErrors }) => error ?? validationErrors.join(" ")}</FieldError>
    </TextField>
  );
}

function PasswordForm({
  email,
  hasPassword,
  onSaved,
}: {
  email: string;
  hasPassword: boolean;
  onSaved: () => void;
}) {
  const t = useTranslations();
  const request = useFetch();
  const toastError = useErrorToast();
  // The first password has no current one to verify, and a forgotten one cannot be typed.
  const [byCode, setByCode] = useState(!hasPassword);
  const [code, setCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  // The rejection of the code or of the current password, whichever is shown.
  const [verifyError, setVerifyError] = useState<string>();

  const lengthError =
    newPassword !== "" && !isPasswordLengthValid(newPassword)
      ? t("profile.account.passwordLength", { min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_LENGTH })
      : undefined;
  const confirmError =
    confirmPassword !== "" && confirmPassword !== newPassword
      ? t("profile.account.passwordMismatch")
      : undefined;

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || lengthError || confirmError) return;

    setPending(true);
    const result = await saveCredential(request, {
      method: "password",
      credential: { password: newPassword },
      verification: byCode
        ? { method: "otp", credential: { code: code.trim() } }
        : { method: "password", credential: { password: currentPassword } },
    });
    setPending(false);

    if (result.ok) {
      toast.success(hasPassword ? t("profile.account.passwordChanged") : t("profile.account.passwordCreated"));
      onSaved();
    } else if (result.error.code === ApiCodeCredential) {
      setVerifyError(byCode ? t("errors.otpIncorrect") : t("profile.account.currentPasswordIncorrect"));
    } else {
      toastError(result.error);
    }
  };

  return (
    <Form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
      {byCode ? (
        <TextField
          isRequired
          autoComplete="one-time-code"
          inputMode="numeric"
          value={code}
          onChange={(value) => {
            setCode(value);
            setVerifyError(undefined);
          }}
          isInvalid={verifyError ? true : undefined}
        >
          <Label>{t("auth.otpCodeLabel")}</Label>
          <InputGroup>
            <InputGroup.Input placeholder={t("profile.account.codePlaceholder", { email })} />
            <InputGroup.Suffix>
              <SendCodeButton email={email} />
            </InputGroup.Suffix>
          </InputGroup>
          <FieldError>{({ validationErrors }) => verifyError ?? validationErrors.join(" ")}</FieldError>
        </TextField>
      ) : (
        <PasswordField
          label={t("profile.account.currentPassword")}
          autoComplete="current-password"
          value={currentPassword}
          onChange={(value) => {
            setCurrentPassword(value);
            setVerifyError(undefined);
          }}
          error={verifyError}
        />
      )}
      {hasPassword && (
        <Link
          className="text-muted self-start text-sm underline"
          onPress={() => {
            setByCode(!byCode);
            setVerifyError(undefined);
          }}
        >
          {byCode ? t("profile.account.verifyByPassword") : t("profile.account.verifyByCode")}
        </Link>
      )}
      <PasswordField
        label={t("profile.account.newPassword")}
        autoComplete="new-password"
        value={newPassword}
        onChange={setNewPassword}
        error={lengthError}
      />
      <PasswordField
        label={t("profile.account.confirmPassword")}
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        error={confirmError}
      />
      <div className="mt-2 flex justify-end gap-3">
        <Button slot="close" variant="tertiary" isDisabled={pending}>
          {t("overlay.cancel")}
        </Button>
        <Button type="submit" variant="inverse" isPending={pending}>
          {t("overlay.save")}
        </Button>
      </div>
    </Form>
  );
}

/** Sets the first password of the account, or changes the current one. */
export function PasswordModal({
  email,
  hasPassword,
  isOpen,
  onOpenChange,
  onSaved,
}: {
  email: string;
  hasPassword: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const t = useTranslations();

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={false}>
      <Modal.Container placement="center">
        <Modal.Dialog className="sm:max-w-110">
          <Modal.Header className="flex flex-row justify-between">
            <Modal.Heading>
              {hasPassword ? t("profile.account.changePassword") : t("profile.account.setPassword")}
            </Modal.Heading>
            <Modal.CloseTrigger className="static" />
          </Modal.Header>
          {/* The padding keeps the focus rings of the inputs from being clipped by the scrollable body. */}
          <Modal.Body className="mt-4 p-1">
            {/* Unmounted along with the dialog, so it always opens blank. */}
            <PasswordForm email={email} hasPassword={hasPassword} onSaved={onSaved} />
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
