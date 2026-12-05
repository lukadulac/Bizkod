import { create } from 'zustand';

/**
 * Lets a screen put the floating Tourist tab bar away while it shows something that needs the
 * whole screen (the map's search panel, the keyboard in the assistant chat). Screens set it only
 * while focused, so it never stays hidden on another tab.
 */
interface TabBarState {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
}

export const useTabBarStore = create<TabBarState>((set) => ({
  hidden: false,
  setHidden: (hidden) => set({ hidden }),
}));
