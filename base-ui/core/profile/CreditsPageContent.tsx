"use client";

import { Chip, cn, EmptyState, Table } from "@heroui/react";
import { OverlayTitle } from "base-ui/layout";
import { useFetch } from "base-ui/platform";
import { Loading } from "hero-next/effects";
import { pageCount, Pagination } from "hero-next/pagination";
import { PaginationBar } from "hero-next/ui/PaginationBar";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CreditTransaction, getBalance, getTransactions, TRANSACTION_PAGE_SIZE } from "./lib";

// The note the api server writes on the sign-up grant, see its `GrantSignUp`.
const SIGN_UP_NOTE = "sign-up grant";

const kindKeys: Record<string, string> = {
  debit: "profile.credits.kinds.debit",
  grant: "profile.credits.kinds.grant",
  recharge: "profile.credits.kinds.recharge",
};

interface TransactionTableProps {
  // `undefined` until the first page is loaded.
  transactions?: Pagination<CreditTransaction>;
  // 1-based.
  page: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}

function TransactionTable({ transactions, page, isLoading, onPageChange }: TransactionTableProps) {
  const t = useTranslations();
  const locale = useLocale();
  const scrollRef = useRef<HTMLDivElement>(null);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  const tokenFormat = new Intl.NumberFormat(locale);
  // A single charge is often far below one credit.
  const amountFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, signDisplay: "exceptZero" });

  const rows = transactions?.items ?? [];

  // A new page starts from its first row.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [transactions]);

  const detail = ({ model, note }: CreditTransaction) =>
    model || (note === SIGN_UP_NOTE ? t("profile.credits.signUpGrant") : note) || "—";

  return (
    // Fills the height of its box at most, and scrolls the rows inside it, below the sticky header.
    <Table className="flex max-h-full flex-col">
      <Table.ScrollContainer
        ref={scrollRef}
        className={cn("min-h-0 overflow-y-auto", { "opacity-60": isLoading && rows.length > 0 })}
      >
        <Table.Content aria-label={t("profile.credits.transactions")} className="min-w-150">
          <Table.Header className="sticky top-0 z-10">
            <Table.Column isRowHeader>{t("profile.credits.time")}</Table.Column>
            <Table.Column>{t("profile.credits.kind")}</Table.Column>
            <Table.Column>{t("profile.credits.detail")}</Table.Column>
            <Table.Column className="text-end">{t("profile.credits.tokens")}</Table.Column>
            <Table.Column className="text-end">{t("profile.credits.amount")}</Table.Column>
          </Table.Header>
          <Table.Body
            // Shown below the header while the first page loads, and when there is no record.
            renderEmptyState={() => (
              <EmptyState className="text-muted-foreground flex h-40 items-center justify-center text-sm">
                {isLoading ? <Loading aria-label={t("overlay.loading")} /> : t("profile.credits.empty")}
              </EmptyState>
            )}
          >
            {rows.map((transaction) => {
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
      {transactions && pageCount(transactions.total, TRANSACTION_PAGE_SIZE) > 1 && (
        <Table.Footer>
          <PaginationBar
            page={page}
            limit={TRANSACTION_PAGE_SIZE}
            total={transactions.total}
            isDisabled={isLoading}
            onPageChange={onPageChange}
            className="w-full"
          />
        </Table.Footer>
      )}
    </Table>
  );
}

export function CreditsPageContent() {
  const t = useTranslations();
  const locale = useLocale();
  const request = useFetch();
  // `undefined` while loading, `null` when it failed.
  const [balance, setBalance] = useState<string | null>();
  // The page shown, `undefined` until the first one is loaded. It stays while another page loads, and when that
  // fails: the request tells the error itself.
  const [transactions, setTransactions] = useState<Pagination<CreditTransaction>>();
  const [page, setPage] = useState(1);
  const [loadingPage, setLoadingPage] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const loadBalance = async () => {
      const result = await getBalance(request, controller.signal);
      if (!controller.signal.aborted) {
        setBalance(result.ok ? result.data.balance : null);
      }
    };
    void loadBalance();
    return () => controller.abort();
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    const loadTransactions = async () => {
      setLoadingPage(true);
      const result = await getTransactions(request, { page, limit: TRANSACTION_PAGE_SIZE }, controller.signal);
      if (controller.signal.aborted) return;
      setLoadingPage(false);
      if (result.ok) {
        setTransactions(result.data);
      }
    };
    void loadTransactions();
    return () => controller.abort();
  }, [request, page]);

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
      {/* Takes the height left in the page without adding its rows to it, so that the page does not scroll and
          the table does. `min-h-72` keeps a few rows on a short screen, where the page scrolls instead. */}
      <div className="relative min-h-72 flex-1">
        <div className="absolute inset-0">
          <TransactionTable
            transactions={transactions}
            page={page}
            isLoading={loadingPage}
            onPageChange={setPage}
          />
        </div>
      </div>
    </>
  );
}
