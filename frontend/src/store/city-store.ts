import { create } from 'zustand';

import type { City } from '@/api/marketplace-types';

/** The City the Tourist is exploring (Home, Map, Guides). Picked on Home; defaults to the first approved city. */
interface CityState {
  city: City | null;
  setCity: (city: City) => void;
}

export const useCityStore = create<CityState>((set) => ({
  city: null,
  setCity: (city) => set({ city }),
}));
