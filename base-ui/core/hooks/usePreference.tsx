import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface Preference {
  locale: string;
  theme: string;
  setLocale: (locale: string) => void;
  setTheme: (theme: string) => void;
}

export const usePreference = create<Preference>()(
  persist(
    (set) => ({
      locale: "zh",
      theme: "dark",

      setLocale: (locale: string) => {
        set({ locale });
      },

      setTheme: (theme: string) => {
        set({ theme });
      },
    }),
    {
      name: "raven-preference",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ locale, theme }) => ({ locale, theme }),
      // Hydration is triggered manually (see PreferenceSync in AppSidebar)
      // so the server and client first render stay consistent.
      skipHydration: true,
    },
  ),
);
