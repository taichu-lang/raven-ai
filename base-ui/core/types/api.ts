// The codes of the api server, keep them in step with its `ApiCode`. Each one has a text in
// `hooks/useErrorToast.tsx`.
export const ApiCodeOK = 0;
export const ApiCodeInput = 1;
// The server does not serve the resource, ex: a model without provider, or the media library.
export const ApiCodeResourceUnavailable = 2;
export const ApiCodeUserAbsent = 10;
export const ApiCodeCredential = 11;
export const ApiCodeTooManyRequest = 12;
// The credential method does not exist, ex: the password has not been set.
export const ApiCodeAuthAbsent = 13;
export const ApiCodeConflict = 14;
export const ApiCodeNotFound = 15;
export const ApiCodeSystem = 99;

// Client-side codes, negative as the api server never sends them.
// The request got no response.
export const ApiCodeNetwork = -1;
// A 401: the session is missing or expired. The api server has no code of its own for it.
export const ApiCodeUnauthorized = -2;

export interface EmptyPayload {
  _reversed: number;
}

export interface ApiResponse<T> {
  code: number;
  // For debugging only: it is not localized, so never show it to the user.
  message?: string;
  data: T;
}

/** A failed api request. Show it by its code (see `useErrorToast`), the message is for debugging only. */
export class ApiError extends Error {
  constructor(
    readonly code: number,
    message?: string,
  ) {
    super(message ?? `api error: ${code}`);
    this.name = "ApiError";
  }
}
