import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { favoritesApi, qk } from '@/api/marketplace';
import { useAuthStore } from '@/store/auth-store';

/** Saved state of Services for the signed-in Tourist, with an optimistic toggle. */
export function useFavorites() {
  const isTourist = useAuthStore((s) => s.user?.role === 'tourist');
  const client = useQueryClient();
  const query = useQuery({
    queryKey: qk.favorites,
    queryFn: favoritesApi.list,
    enabled: isTourist,
  });
  const savedIds = new Set((query.data ?? []).map((f) => f.service.id));

  const toggle = useMutation({
    mutationFn: ({ serviceId, saved }: { serviceId: string; saved: boolean }) =>
      saved ? favoritesApi.remove(serviceId) : favoritesApi.add(serviceId),
    onSettled: () => client.invalidateQueries({ queryKey: qk.favorites }),
  });

  return {
    enabled: isTourist,
    favorites: query.data ?? [],
    query,
    isSaved: (serviceId: string) => savedIds.has(serviceId),
    toggle: (serviceId: string) => toggle.mutate({ serviceId, saved: savedIds.has(serviceId) }),
  };
}
