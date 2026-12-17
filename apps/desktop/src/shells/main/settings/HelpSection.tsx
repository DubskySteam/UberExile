// Settings → Help: report a bug, copy the diagnostics, open the app log, opt in to crash reports.
import { useState } from 'react';
import { commands, errorMessage } from '@/core/ipc';
import { useSettings } from '@/core/settings';
import { Button, Card, Checkbox } from '@/shared/ui';
import { ReportBugButton } from '../help/ReportBugButton';
import { copyDiagnostics } from '../help/report-bug';

export function HelpSection() {
  const crashReports = useSettings((s) => s.settings.diagnostics.crashReports);
  const update = useSettings((s) => s.update);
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
          or character names. It only leaves your PC when you attach it to a report, or as the last
          lines of a crash report.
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
      <Card title="Crash reports">
        <Checkbox
          label="Send anonymous crash reports"
          hint="This helps me fix bugs fast and reliably."
          checked={crashReports}
          onChange={(e) => void update({ diagnostics: { crashReports: e.target.checked } })}
        />
        <p className="mt-3 text-sm text-muted">
          When the app crashes or a page breaks, a report goes to Sentry (servers in the EU): the
          error, where in the code it happened, the app and Windows version, and the log lines just
          before it. Your Windows user name, PC name, character names and IP address are left out.
          Off until you turn it on; turning it off stops reports at once.
        </p>
      </Card>
      {problem && <p className="text-xs text-danger">{problem}</p>}
    </>
  );
}
