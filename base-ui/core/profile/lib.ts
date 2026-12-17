import type { ApiFetch } from "base-ui/platform";
import { EmptyPayload } from "base-ui/types/api";
import { AuthMethod, EmailCredential, OTPCredential } from "base-ui/types/profile";

/**
 * A login method enabled for the user. `name` is the account it is bound to: the email or the WeChat nickname.
 * `otp` is listed for every account with an email, and only for those.
 */
export interface Credential {
  method: AuthMethod;
  name: string;
}

// The same shapes as the login, without the email: the api server takes it from the account.
type CredentialPayload =
  | { method: "password"; credential: Pick<EmailCredential, "password"> }
  | { method: "otp"; credential: Pick<OTPCredential, "code"> };

/**
 * Adds a login method, or replaces the one of the same method. `verification` proves the ownership of the
 * account with a login method it already has.
 */
export type SaveCredentialInput = Extract<CredentialPayload, { method: "password" }> & {
  verification: CredentialPayload;
};

// The amounts are decimal strings, as the api server keeps more digits than a number can hold.
export interface CreditBalance {
  user_id: number;
  balance: string;
}

export type TransactionKind = "debit" | "grant" | "recharge";

export interface CreditTransaction {
  id: number;
  kind: TransactionKind;
  // Signed: negative for the charges.
  amount: string;
  model?: string;
  conversation_id?: string;
  // Only for the charges priced by token.
  tokens?: { total?: number };
  note?: string;
  // Unix timestamp in seconds.
  created_at: number;
}

export const TRANSACTION_PAGE_SIZE = 20;

export function getCredentials(request: ApiFetch, signal?: AbortSignal) {
  return request<Credential[]>("/api/v1/auth/credentials", { errorKey: "profile.account.loadFailed", signal });
}

/** Shows no error itself: the form tells a failed verification next to its field. */
export function saveCredential(request: ApiFetch, input: SaveCredentialInput) {
  return request<EmptyPayload>("/api/v1/auth/credentials", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
    silent: true,
  });
}

export function getBalance(request: ApiFetch, signal?: AbortSignal) {
  return request<CreditBalance>("/api/v1/billing/balance", {
    errorKey: "profile.credits.balanceFailed",
    signal,
  });
}

/** Newest first; `from` is the id of the last transaction of the previous page. */
export function getTransactions(request: ApiFetch, from?: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ limit: String(TRANSACTION_PAGE_SIZE) });
  if (from) {
    query.set("from", String(from));
  }

  return request<CreditTransaction[]>(`/api/v1/billing/transactions?${query}`, {
    errorKey: "profile.credits.transactionsFailed",
    signal,
  });
}
