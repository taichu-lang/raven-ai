import {
  ApiCodeNetwork,
  ApiCodeOK,
  ApiCodeSystem,
  ApiCodeUnauthorized,
  ApiError,
  ApiResponse,
} from "base-ui/types/api";

/** Sends a request to a path of the api server, as `fetch` does. */
export type RawFetch = (path: string, init?: RequestInit) => Promise<Response>;

export interface ApiRequestInit extends RequestInit {
  /** The message key of the toast title, telling what failed; without it the toast only shows the reason. */
  errorKey?: string;
  /** The values of the `errorKey` message. */
  errorValues?: Record<string, string | number>;
  /** Shows no toast: for the background requests, and when the caller shows the error itself. */
  silent?: boolean;
}

/** `url` is the url of the response, to resolve the relative urls of the data against the api server. */
export type ApiResult<T> = { ok: true; data: T; url: string } | { ok: false; error: ApiError };

/** Requests a path of the api server (ex: `/api/v1/media`); see `useFetch`. */
export type ApiFetch = <T>(path: string, init?: ApiRequestInit) => Promise<ApiResult<T>>;

/**
 * Sends a request to the api server and returns its data, along with the url of the response. Every failure is
 * thrown as an ApiError, an aborted request too. Components use `useFetch`, which shows the error as well.
 *
 * A few endpoints (ex: /api/v1/catalogs) answer the bare data on success, without the `code` envelope.
 */
export async function requestApi<T>(
  request: RawFetch,
  path: string,
  init?: RequestInit,
): Promise<{ data: T; url: string }> {
  let client: Response;
  try {
    client = await request(path, init);
  } catch (err) {
    throw new ApiError(ApiCodeNetwork, String(err));
  }

  if (client.status === 401) {
    throw new ApiError(ApiCodeUnauthorized);
  }

  let body: unknown;
  try {
    body = await client.json();
  } catch {
    // Not from the api server, ex: the error page of a gateway.
    throw new ApiError(ApiCodeSystem, `${path}: ${client.status}`);
  }

  const envelope = isEnvelope<T>(body) ? body : null;
  if (envelope && envelope.code !== ApiCodeOK) {
    throw new ApiError(envelope.code, envelope.message);
  }
  if (!client.ok) {
    throw new ApiError(ApiCodeSystem, `${path}: ${client.status}`);
  }

  return { data: envelope ? envelope.data : (body as T), url: client.url };
}

function isEnvelope<T>(body: unknown): body is ApiResponse<T> {
  return typeof body === "object" && body !== null && "code" in body && typeof body.code === "number";
}
