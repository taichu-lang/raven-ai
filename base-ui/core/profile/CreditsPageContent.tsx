"use client";

import { Chip, cn, Table } from "@heroui/react";
import { useFetch } from "base-ui/platform";
import { Loading } from "hero-next/effects";
import { Button } from "hero-next/ui/Button";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { OverlayTitle } from "../layout/OverlayPage";
import { CreditTransaction, getBalance, getTransactions, TRANSACTION_PAGE_SIZE } from "./lib";

// The note the api server writes on the sign-up grant, see its `GrantSignUp`.
const SIGN_UP_NOTE = "sign-up grant";

const kindKeys: Record<string, string> = {
  debit: "profile.credits.kinds.debit",
  grant: "profile.credits.kinds.grant",
  recharge: "profile.credits.kinds.recharge",
};

function TransactionTable({ transactions }: { transactions: CreditTransaction[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  const tokenFormat = new Intl.NumberFormat(locale);
  // A single charge is often far below one credit.
  const amountFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, signDisplay: "exceptZero" });

  const detail = ({ model, note }: CreditTransaction) =>
    model || (note === SIGN_UP_NOTE ? t("profile.credits.signUpGrant") : note) || "—";

  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={t("profile.credits.transactions")} className="min-w-150">
          <Table.Header>
            <Table.Column isRowHeader>{t("profile.credits.time")}</Table.Column>
            <Table.Column>{t("profile.credits.kind")}</Table.Column>
            <Table.Column>{t("profile.credits.detail")}</Table.Column>
            <Table.Column className="text-end">{t("profile.credits.tokens")}</Table.Column>
            <Table.Column className="text-end">{t("profile.credits.amount")}</Table.Column>
          </Table.Header>
          <Table.Body>
            {transactions.map((transaction) => {
              const amount = Number(transaction.amount);
              const kindKey = kindKeys[transaction.kind];

              return (
                <Table.Row key={transaction.id} id={transaction.id}>
                  <Table.Cell className="whitespace-nowrap">
                    {dateFormat.format(transaction.created_at * 1000)}
                  </Table.Cell>
                  <Table.Cell>
                    <Chip size="sm" variant="soft" color={amount > 0 ? "success" : "default"}>
                      {kindKey ? t(kindKey) : transaction.kind}
                    </Chip>
                  </Table.Cell>
                  <Table.Cell>{detail(transaction)}</Table.Cell>
                  <Table.Cell className="text-end tabular-nums">
                    {transaction.tokens?.total ? tokenFormat.format(transaction.tokens.total) : "—"}
                  </Table.Cell>
                  <Table.Cell className={cn("text-end tabular-nums", { "text-success": amount > 0 })}>
                    {amountFormat.format(amount)}
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}

export function CreditsPageContent() {
  const t = useTranslations();
  const locale = useLocale();
  const request = useFetch();
  // `undefined` while loading, `null` when it failed.
  const [balance, setBalance] = useState<string | null>();
  const [transactions, setTransactions] = useState<CreditTransaction[] | null>();
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const loadBalance = async () => {
      const result = await getBalance(request, controller.signal);
      if (!controller.signal.aborted) {
        setBalance(result.ok ? result.data.balance : null);
      }
    };
    const loadTransactions = async () => {
      const result = await getTransactions(request, undefined, controller.signal);
      if (!controller.signal.aborted) {
        setTransactions(result.ok ? result.data : null);
        setHasMore(result.ok && result.data.length === TRANSACTION_PAGE_SIZE);
      }
    };
    void loadBalance();
    void loadTransactions();
    return () => controller.abort();
  }, [request]);

  const loadMore = async () => {
    const signal = controllerRef.current?.signal;
    setLoadingMore(true);
    const result = await getTransactions(request, transactions?.at(-1)?.id, signal);
    if (signal?.aborted) return;
    setLoadingMore(false);
    if (result.ok) {
      setTransactions((prev) => [...(prev ?? []), ...result.data]);
      setHasMore(result.data.length === TRANSACTION_PAGE_SIZE);
    }
  };

  return (
    <>
      <OverlayTitle title={t("profile.credits.title")} subTitle={t("profile.credits.subtitle")} />
      <div className="border-border rounded-xl border p-4">
        <p className="text-muted-foreground text-sm">{t("profile.credits.balance")}</p>
        <div className="mt-1 flex h-9 items-center text-3xl font-medium tabular-nums">
          {balance === undefined ? (
            <Loading aria-label={t("overlay.loading")} />
          ) : balance === null ? (
            "—"
          ) : (
            new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(Number(balance))
          )}
        </div>
      </div>
      <p className="text-muted-foreground mt-8 mb-3 text-base">{t("profile.credits.transactions")}</p>
      {transactions === undefined ? (
        <Loading aria-label={t("overlay.loading")} />
      ) : transactions === null ? (
        <p className="text-muted-foreground text-sm">{t("profile.credits.transactionsFailed")}</p>
      ) : transactions.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("profile.credits.empty")}</p>
      ) : (
        <>
          <TransactionTable transactions={transactions} />
          {hasMore && (
            <Button
              variant="outline"
              className="mt-4 self-center"
              isPending={loadingMore}
              onPress={() => void loadMore()}
            >
              {t("profile.credits.loadMore")}
            </Button>
          )}
        </>
      )}
    </>
  );
}
