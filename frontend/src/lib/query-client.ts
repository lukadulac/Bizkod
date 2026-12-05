import { QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

/**
 * Server state (services, bookings, profile…) lives in TanStack Query; client state (session) in
 * Zustand. Mutations invalidate the query keys they change.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Don't retry what the server rejected on purpose (404, 403, validation); do retry network hiccups.
      retry: (failureCount, error) => {
        if (isAxiosError(error) && error.response && error.response.status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});
