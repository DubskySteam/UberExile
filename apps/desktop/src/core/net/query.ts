// The one TanStack QueryClient of the main window. Shared so non-React code (hotkey actions)
// can reuse cached queries via `queryClient.fetchQuery(...)`.
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
});
