// Settings → Data: storage per kind, and data per league with "delete data from older leagues".
import { useState } from 'react';
import { LeagueDataCard } from './LeagueDataCard';
import { StorageCard } from './StorageCard';

/** Saves are debounced: re-read the sizes a moment after a delete. */
const RESIZE_AFTER_DELETE_MS = 1_500;

export function DataSection() {
  const [refresh, setRefresh] = useState(0);
  return (
    <>
      <StorageCard refresh={refresh} />
      <LeagueDataCard
        onDeleted={() => setTimeout(() => setRefresh((n) => n + 1), RESIZE_AFTER_DELETE_MS)}
      />
    </>
  );
}
