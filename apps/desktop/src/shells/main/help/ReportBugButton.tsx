import { useState } from 'react';
import { errorMessage } from '@/core/ipc';
import { Button } from '@/shared/ui';
import { openBugReport } from './report-bug';

/** Opens a GitHub issue with the diagnostics filled in; says so when the browser can't open. */
export function ReportBugButton({ variant = 'ghost' }: { variant?: 'primary' | 'ghost' }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <>
      <Button
        variant={variant}
        onClick={() => {
          setFailed(null);
          openBugReport().catch((e: unknown) => {
            console.error(`bug report: ${errorMessage(e)}`);
            setFailed('Could not open the browser. Please report it on our Discord server.');
          });
        }}
      >
        Report a bug
      </Button>
      {failed && <span className="text-xs text-danger">{failed}</span>}
    </>
  );
}
