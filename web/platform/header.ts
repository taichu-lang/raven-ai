import "server-only";

import { getSessionToken } from "base-ui/platform/cookie";

import packageJson from "@/package.json";

// Declares the client to the api server. Written by the next.js server rather than the browser: the route
// handlers build the upstream headers themselves and drop what the browser sent.
export const appHeaders: Record<string, string> = {
  "X-App-Type": "web",
  "X-App-Version": packageJson.version,
};

// The headers of a request to the api server on behalf of the session user.
export async function buildServerHeaders(): Promise<Record<string, string>> {
  const token = await getSessionToken();

  if (token) {
    return {
      ...appHeaders,
      Authorization: `Bearer ${token}`,
    };
  }

  return appHeaders;
}
