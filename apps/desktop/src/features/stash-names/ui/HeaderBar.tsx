// Page header: how many tabs and which theme, then the glyph test (development builds only) and
// Start over.
import { useFeatureSettings } from '@/core/settings';
import { Button, PageActions, PageChip } from '@/shared/ui';
import { MAX_TABS, stashNamesOwner } from '../settings';
import { useStashVisit } from '../store';
import { activeTheme } from '../theme';

export function HeaderBar() {
  const [s] = useFeatureSettings(stashNamesOwner);
  const testing = useStashVisit((v) => v.testing);
  return (
    <>
      <PageChip>
        <b className="font-mono">{s.tabs.length}</b> of {MAX_TABS} tabs ·{' '}
        {activeTheme(s)?.label ?? 'Custom'}
      </PageChip>
      <PageActions
        primary={<Button onClick={() => useStashVisit.setState({ next: 0 })}>Start over</Button>}
      >
        {import.meta.env.DEV && (
          <Button onClick={() => useStashVisit.setState({ testing: !testing })}>
            {testing ? 'Back to tabs' : 'Glyph test'}
          </Button>
        )}
      </PageActions>
    </>
  );
}
