import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface Preference {
  locale: string;
  theme: string;
  // Selected model id, null means "auto".
  model: string | null;
  // Selected image model id, null means the server default. It runs the image mode and the image tool.
  imageModel: string | null;
  setLocale: (locale: string) => void;
  setTheme: (theme: string) => void;
  setModel: (model: string | null) => void;
  setImageModel: (model: string | null) => void;
}

export const usePreference = create<Preference>()(
  persist(
    (set) => ({
      locale: "zh",
      theme: "dark",
      model: null,
      imageModel: null,

      setLocale: (locale: string) => {
        set({ locale });
      },

      setTheme: (theme: string) => {
        set({ theme });
      },

      setModel: (model: string | null) => {
        set({ model });
      },

      setImageModel: (imageModel: string | null) => {
        set({ imageModel });
      },
    }),
    {
      name: "raven-preference",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ locale, theme, model, imageModel }) => ({ locale, theme, model, imageModel }),
      // Hydration is triggered manually (see PreferenceSync in AppSidebar)
      // so the server and client first render stay consistent.
      skipHydration: true,
    },
  ),
);
