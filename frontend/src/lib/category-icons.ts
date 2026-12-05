import {
  Accessibility,
  Camera,
  Compass,
  Heart,
  House,
  Landmark,
  Leaf,
  MapPin,
  Moon,
  Mountain,
  Palette,
  PawPrint,
  Trophy,
  User,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';

import { THEME } from '@/lib/theme';

// Categories carry a Lucide icon name (backend seed-data.ts); this maps it to the component.
const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  moon: Moon,
  landmark: Landmark,
  mountain: Mountain,
  leaf: Leaf,
  palette: Palette,
  home: House,
  house: House,
  trophy: Trophy,
  camera: Camera,
  'map-pin': MapPin,
  user: User,
  users: Users,
  heart: Heart,
  accessibility: Accessibility,
  'paw-print': PawPrint,
};

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && ICONS[name]) || Compass;
}

/** The category's colour from the API ("#RRGGBB"), or the brand sage. */
export function categoryColor(category: { color: string | null } | null | undefined): string {
  return category?.color ?? THEME.sage;
}

/** The user's favorite categories first (in their order), then the rest as they were. */
export function favoritesFirst<C extends { id: string }>(
  categories: C[],
  favoriteIds: string[],
): C[] {
  const rank = (c: C) => {
    const i = favoriteIds.indexOf(c.id);
    return i === -1 ? favoriteIds.length : i;
  };
  return categories
    .map((c, index) => ({ c, index }))
    .sort((a, b) => rank(a.c) - rank(b.c) || a.index - b.index)
    .map(({ c }) => c);
}

/** The category that best describes a Service on the map: its first theme, else its first tag. */
export function primaryCategory<C extends { kind: string }>(categories: C[]): C | undefined {
  return categories.find((c) => c.kind === 'theme') ?? categories[0];
}
