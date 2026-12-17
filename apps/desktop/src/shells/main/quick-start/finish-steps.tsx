// The quick start's last two steps: the crash reports question (nothing preselected) and the
// summary that opens the app.
import { GAME_LABEL } from '@uberexile/domain';
import { Ban, Send } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { useLogPath } from '@/core/log';
import { openExternal } from '@/core/net/main';
import { PROJECT } from '@/core/project';
import { useSettings } from '@/core/settings';
import { FONTS, THEMES } from '@/core/theme';
import { usePresenceToggle } from './discord-step';
import { ChoiceTile, Diamond } from './parts';

export const PRIVACY_URL = `${PROJECT.repoUrl}/blob/master/docs/legal/privacy.md`;

const IN_A_REPORT = [
  'The error and where in the app it happened',
  'App and Windows version',
  'The last lines of the app log',
];

/** `answer`: null until the player picks one; the setting follows the pick. */
export function CrashReportsStep({
  answer,
  onAnswer,
}: {
  answer: boolean | null;
  onAnswer: (send: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="Crash reports" className="grid grid-cols-2 gap-3.5">
        <ChoiceTile
          className="h-38"
          checked={answer === true}
          onSelect={() => onAnswer(true)}
          title="Yes, send them"
          line="Off again any time in Settings → Help."
          icon={<Send aria-hidden="true" size={24} className="text-accent" />}
        />
        <ChoiceTile
          className="h-38"
          checked={answer === false}
          onSelect={() => onAnswer(false)}
          title="No thanks"
          line="Nothing is sent. You can still report bugs."
          icon={<Ban aria-hidden="true" size={24} className="text-muted" />}
        />
      </div>
      <section
        aria-label="What a report holds"
        className="flex flex-col gap-2 rounded-xl border border-dashed border-border px-5 py-4"
      >
        <h2 className="text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
          In a report
        </h2>
        <ul className="flex flex-col gap-1.5">
          {IN_A_REPORT.map((line) => (
            <li key={line} className="flex items-center gap-2.5 text-sm">
              <Diamond className="size-1.5 bg-accent" />
              {line}
            </li>
          ))}
        </ul>
      </section>
      <button
        type="button"
        className="self-start text-sm text-accent underline-offset-2 hover:underline"
        onClick={() => void openExternal(PRIVACY_URL).catch(() => {})}
      >
        What exactly is sent
      </button>
    </div>
  );
}

/** `discord`: the Discord Presence tool when its step was shown, else null. */
export function DoneStep({ discord }: { discord: FeatureDefinition | null }) {
  const s = useSettings((st) => st.settings);
  const detected = useLogPath((st) => st.detected);
  const rows: [string, string][] = [
    ['Game', GAME_LABEL[s.game]],
    ['Client.txt', s.clientLogPath || detected ? 'found' : 'not yet, found once the game runs'],
    ['Theme', THEMES.find((t) => t.id === s.theme)?.label ?? s.theme],
    ['Font', FONTS.find((f) => f.id === s.font)?.label ?? s.font],
  ];
  return (
    <dl className="m-0 grid grid-cols-[max-content_1fr] divide-y divide-border rounded-xl border border-border bg-panel text-sm">
      {rows.map(([k, v]) => (
        <Row key={k} name={k} value={v} />
      ))}
      {discord && <DiscordRow feature={discord} />}
      <Row name="Crash reports" value={s.diagnostics.crashReports ? 'on' : 'off'} />
    </dl>
  );
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid items-center gap-x-10 px-5 py-3">
      <dt className="text-muted">{name}</dt>
      <dd className="m-0 font-medium">{value}</dd>
    </div>
  );
}

function DiscordRow({ feature }: { feature: FeatureDefinition }) {
  const [presence] = usePresenceToggle(feature);
  return <Row name="Discord" value={presence.enabled ? 'shows what you play' : 'off'} />;
}
