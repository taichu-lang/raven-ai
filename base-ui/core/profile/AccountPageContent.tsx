"use client";

import { useFetch } from "base-ui/platform";
import { AuthMethod } from "base-ui/types/profile";
import { Loading } from "hero-next/effects";
import { Button } from "hero-next/ui/Button";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { OverlayTitle } from "../layout/OverlayPage";
import { Credential, getCredentials } from "./lib";
import { PasswordModal } from "./PasswordModal";

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground text-sm wrap-break-word">{description}</p>
      </div>
      {children}
    </div>
  );
}

function LoginMethods({
  credentials,
  onPasswordSaved,
}: {
  credentials: Credential[];
  onPasswordSaved: () => void;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);

  const find = (method: AuthMethod) => credentials.find((credential) => credential.method === method);
  // Every account with an email can log in with a code.
  const email = find("otp")?.name ?? "";
  const hasPassword = !!find("password");
  const wechat = find("wechat");

  const passwordDescription = !email
    ? t("profile.account.passwordNeedsEmail")
    : hasPassword
      ? t("profile.account.passwordSet")
      : t("profile.account.passwordUnset");

  return (
    <div className="border-border divide-separator divide-y rounded-xl border">
      <Row title={t("profile.account.email")} description={email || t("profile.account.emailUnset")} />
      <Row title={t("profile.account.password")} description={passwordDescription}>
        <Button variant="outline" className="shrink-0" isDisabled={!email} onPress={() => setOpen(true)}>
          {hasPassword ? t("profile.account.changePassword") : t("profile.account.setPassword")}
        </Button>
      </Row>
      {wechat && (
        <Row title={t("profile.account.wechat")} description={wechat.name || t("profile.account.linked")} />
      )}
      <PasswordModal
        email={email}
        hasPassword={hasPassword}
        isOpen={open}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false);
          onPasswordSaved();
        }}
      />
    </div>
  );
}

export function AccountPageContent() {
  const t = useTranslations();
  const request = useFetch();
  const [credentials, setCredentials] = useState<Credential[] | null>(null);
  const [loading, setLoading] = useState(true);

  // The password is bound to the email of the account, which names the otp login.
  const handlePasswordSaved = () =>
    setCredentials((prev) => {
      const otp = prev?.find(({ method }) => method === "otp");
      return prev && otp && !prev.some(({ method }) => method === "password")
        ? [...prev, { method: "password", name: otp.name }]
        : prev;
    });

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const result = await getCredentials(request, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      if (result.ok) {
        setCredentials(result.data);
      }
      setLoading(false);
    };
    void load();
    return () => controller.abort();
  }, [request]);

  return (
    <>
      <OverlayTitle title={t("profile.account.title")} subTitle={t("profile.account.subtitle")} />
      {loading ? (
        <Loading aria-label={t("overlay.loading")} />
      ) : credentials ? (
        <LoginMethods credentials={credentials} onPasswordSaved={handlePasswordSaved} />
      ) : (
        <p className="text-muted-foreground text-sm">{t("profile.account.loadFailed")}</p>
      )}
    </>
  );
}
