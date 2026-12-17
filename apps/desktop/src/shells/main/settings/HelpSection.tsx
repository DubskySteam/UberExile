// Settings → Help: report a bug, copy the diagnostics, open the app log.
import { useState } from 'react';
import { commands, errorMessage } from '@/core/ipc';
import { Button, Card } from '@/shared/ui';
import { ReportBugButton } from '../help/ReportBugButton';
import { copyDiagnostics } from '../help/report-bug';

export function HelpSection() {
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fail = (what: string) => (e: unknown) => {
    console.error(`${what}: ${errorMessage(e)}`);
    setProblem(`${what[0]?.toUpperCase()}${what.slice(1)} didn't work: ${errorMessage(e)}`);
  };
  return (
    <>
      <Card title="Report a problem">
        <p className="text-sm text-muted">
          “Report a bug” opens a GitHub issue with the app version, Windows version, game and the
          latest errors filled in. Your Windows user name, character names and IP addresses are left
          out. You only describe what happened.
        </p>
        <p className="mt-2 text-sm text-muted">
          No GitHub account? Copy the diagnostics and paste them into the Discord server instead.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ReportBugButton variant="primary" />
          <Button
            onClick={() => {
              setProblem(null);
              setCopied(false);
              copyDiagnostics()
                .then(() => setCopied(true))
                .catch(fail('copying the diagnostics'));
            }}
          >
            {copied ? 'Copied' : 'Copy diagnostics'}
          </Button>
        </div>
      </Card>

      <Card title="App log">
        <p className="text-sm text-muted">
          The app writes errors and crashes to a log file on this PC, without your Windows user name
          or character names. It never leaves your PC unless you attach it to a report.
        </p>
        <div className="mt-3">
          <Button
            onClick={() => {
              setProblem(null);
              commands.diagnosticsOpenLogFolder().catch(fail('opening the log folder'));
            }}
          >
            Open log folder
          </Button>
        </div>
      </Card>
      {problem && <p className="text-xs text-danger">{problem}</p>}
    </>
  );
}
