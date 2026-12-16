import { requestApi, useFetch, useRavenPlatform } from "base-ui/platform";
import { AuthMethod, LoginRequest, User, UserAuth } from "base-ui/types/profile";
import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useErrorToast } from "./useErrorToast";

// `unknown` means the session has not been checked yet (ex: the page has just loaded).
export type AuthStatus = "unknown" | "authenticated" | "anonymous";

interface AuthState {
  user: User | null;
  status: AuthStatus;
  method: AuthMethod;
  isModalOpen: boolean;
  // `false` on the server and during the hydration render, `true` once the persisted state is applied on the
  // client. Gate any UI that depends on the persisted `user` with it, otherwise the SSR html paints the
  // logged-out state first.
  hydrated: boolean;

  setHydrated: () => void;
  toggleAuthModal: (open: boolean) => void;
  setMethod: (method: AuthMethod) => void;
  setUser: (user: User) => void;
  setAnonymous: () => void;
  signOut: () => void;
}

// Only `user` is persisted, so the profile can be rendered right after a reload. `status` is deliberately not
// persisted: it stays `unknown` until `restore` has verified the session with the backend. The storage is
// synchronous, so zustand hydrates on creation. `useSyncExternalStore` renders `getInitialState()` while
// hydrating (matches the server render), then re-renders with the persisted user right after, without a
// mismatch.
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      status: "unknown",
      method: "wechat",
      isModalOpen: false,
      hydrated: false,

      setHydrated: () => set({ hydrated: true }),
      toggleAuthModal: (open) => set({ isModalOpen: open }),
      setMethod: (method) => set({ method }),
      signOut: () => set({ user: null, status: "anonymous" }),
      setUser: (user: User) => set({ user, status: "authenticated" }),
      setAnonymous: () => set({ user: null, status: "anonymous" }),
    }),
    {
      name: "raven-auth",
      partialize: (state) => ({ user: state.user }),
      // Never runs on the server (no storage). On the client it runs synchronously at creation, but React
      // still renders `getInitialState()` (hydrated = false) for the hydration pass, so the flag flips only
      // after hydration finishes.
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);

export const useAuthHydrated = () => useAuth((s) => s.hydrated);

/**
 * Keeps the auth state in step with the api server. Mount it once (LoginModal does), it:
 *
 * - restores the session on mount: the persisted profile is shown already, this asks the backend who the token
 *   belongs to and sets the status from `unknown` to `authenticated` or `anonymous`;
 * - signs the user out when the api server rejects the session mid-way (ex: the token expired while the app
 *   stayed open); the platform fetch has cleared the token already. Only a verified session asks to log in
 *   again: while the status is `unknown` the restore settles it, and an anonymous user has nothing to lose.
 */
export function useSessionGuard() {
  const { device, tokenStore, subscribeUnauthorized } = useRavenPlatform();
  const request = useFetch();

  useEffect(
    () =>
      subscribeUnauthorized(() => {
        const { status, setAnonymous, toggleAuthModal } = useAuth.getState();
        if (status === "authenticated") {
          setAnonymous();
          toggleAuthModal(true);
        }
      }),
    [subscribeUnauthorized],
  );

  useEffect(() => {
    const { setUser, setAnonymous } = useAuth.getState();
    const restore = async () => {
      // Web: `token` is always null, the HttpOnly cookie is attached by the browser (and by the next.js
      // route). Desktop: the platform fetch sends the same cached token as the bearer header.
      const token = await tokenStore.get().catch(() => null);
      if (device === "desktop" && !token) {
        setAnonymous();
        return;
      }

      const result = await request<User>("/api/v1/auth/me", { silent: true });
      if (result.ok) {
        setUser(result.data);
      } else {
        // 401: the platform fetch has cleared the rejected token already. Other failures do not drop the
        // token, it may still be valid.
        setAnonymous();
      }
    };

    void restore();
  }, [device, tokenStore, request]);
}

export function useAuthExt() {
  const { baseUrl, tokenStore } = useRavenPlatform();
  const setUser = useAuth((s) => s.setUser);
  const signOut = useAuth((s) => s.signOut);
  const toggleAuthModal = useAuth((s) => s.toggleAuthModal);
  const [pending, setPending] = useState<boolean>(false);
  const toastError = useErrorToast();

  // Throws on a failure (an ApiError when the api server rejects the login), the form shows it.
  const login = useCallback(
    async (req: LoginRequest): Promise<void> => {
      try {
        setPending(true);
        // A plain fetch, as there is no session yet.
        const { data } = await requestApi<UserAuth>(
          (path, init) => fetch(`${baseUrl}${path}`, init),
          "/api/v1/auth/login",
          {
            method: "POST",
            body: JSON.stringify(req),
            headers: {
              "Content-Type": "application/json",
            },
          },
        );

        const { token, expires_at, ...user } = data;
        // Each platform decides where the token is persisted (HttpOnly cookie, system keychain, ...).
        await tokenStore.set(token, expires_at);
        setUser(user);

        // Close the login modal once authed.
        toggleAuthModal(false);
      } finally {
        setPending(false);
      }
    },
    [baseUrl, tokenStore, setUser, toggleAuthModal],
  );

  const logout = useCallback(async () => {
    try {
      await tokenStore.clear();
    } catch (err) {
      toastError(err);
      return;
    }
    signOut();
  }, [tokenStore, signOut, toastError]);

  return { pending, login, logout };
}
