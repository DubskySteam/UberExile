// First-run quick start: in place of the sidebar and page (the title bar stays), one step per
// screen. The question stands on the left (the stage), the choice on the right. Shown while
// `quickStart.done` is false, which only a new install starts with. Every step applies its choice
// at once; finishing or "Skip setup" sets `done`. A new install already starts on the Dashboard;
// the last step's button opens it explicitly.
import { type ReactNode, useState } from 'react';
import { supportsGame } from '@/core/feature';
import { START_PAGE, useNav } from '@/core/nav';
import { useSettings } from '@/core/settings';
import { Button } from '@/shared/ui';
import { findFeature } from '../registry';
import { DISCORD_FEATURE_ID, DiscordStep } from './discord-step';
import { CrashReportsStep, DoneStep } from './finish-steps';
import { type QuickStartStep, Stage } from './parts';
import { FontStep, GameStep, HotkeysStep, LogStep, ThemeStep } from './steps';

export const QUICK_START_STEPS: readonly QuickStartStep[] = [
  {
    id: 'game',
    label: 'Game',
    title: 'Which game do you play?',
    lead: 'The tools follow the game you pick here. Play both? Pick either: the app switches by itself when you start the other game.',
  },
  {
    id: 'log',
    label: 'Client.txt',
    title: 'The game’s log file',
    lead: 'The game writes zone changes, trade whispers and level-ups to a file called Client.txt. The Trade Manager and the Dashboard read it; the other tools work without it.',
  },
  {
    id: 'theme',
    label: 'Theme',
    title: 'Pick a look',
    lead: 'The app changes as you pick, and the overlay follows.',
  },
  {
    id: 'font',
    label: 'Font',
    title: 'Pick a font',
    lead: 'For the app and the overlay. The sample shows a page title, a trade and an item in it.',
  },
  {
    id: 'hotkeys',
    label: 'Hotkeys',
    title: 'Hotkeys at a glance',
    lead: 'Hover an item in the game, then press a key. They work while the game is in front, and you can change or turn off any of them on the Hotkeys page.',
  },
  {
    id: 'discord',
    label: 'Discord',
    title: 'Show what you play on Discord?',
    lead: 'While the game runs, your Discord profile can show where you are, your class and level, and the league. Your character name stays hidden unless you add it. Anyone who can see your profile sees this.',
  },
  {
    id: 'crash-reports',
    label: 'Crash reports',
    title: 'Send anonymous crash reports?',
    lead: 'This helps me fix bugs fast and reliably. When the app crashes or a page breaks, a report goes to Sentry, on servers in the EU.',
  },
  {
    id: 'done',
    label: 'Done',
    title: 'You’re set',
    lead: 'All of it can be changed in Settings. Start the game and the tools pick it up.',
  },
];

export function QuickStart() {
  const update = useSettings((s) => s.update);
  const go = useNav((s) => s.go);
  const [index, setIndex] = useState(0);
  const [crashAnswer, setCrashAnswer] = useState<boolean | null>(null);
  const game = useSettings((s) => s.settings.game);
  // The Discord step needs the Discord Presence tool, for the game picked in step 1.
  const discordTool = findFeature(DISCORD_FEATURE_ID);
  const discord = discordTool?.settings && supportsGame(discordTool, game) ? discordTool : null;
  const steps = QUICK_START_STEPS.filter((s) => s.id !== 'discord' || discord);
  const step = steps[index] ?? steps[0];
  const last = index === steps.length - 1;
  const waiting = step?.id === 'crash-reports' && crashAnswer === null;

  const save = (patch: Parameters<typeof update>[0]) =>
    void update(patch).catch((e: unknown) => console.error('quick start: saving failed', e));
  const close = () => save({ quickStart: { done: true } });
  const finish = () => {
    go(START_PAGE);
    close();
  };
  const answer = (send: boolean) => {
    setCrashAnswer(send);
    save({ diagnostics: { crashReports: send } });
  };

  const body: Record<string, ReactNode> = {
    game: <GameStep />,
    log: <LogStep />,
    theme: <ThemeStep />,
    font: <FontStep />,
    hotkeys: <HotkeysStep />,
    discord: discord && <DiscordStep feature={discord} />,
    'crash-reports': <CrashReportsStep answer={crashAnswer} onAnswer={answer} />,
    done: <DoneStep discord={discord} />,
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
      <Stage steps={steps} index={index} onSkip={last ? undefined : close} />
      <section
        aria-labelledby="quick-start-title"
        className="flex min-h-0 min-w-0 flex-col px-14 pt-10 pb-8"
      >
        {/* Centred when it fits; a small window scrolls instead of cutting the top off. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="my-auto">{step && body[step.id]}</div>
        </div>
        <footer className="flex shrink-0 items-center justify-end gap-2.5 pt-6">
          {waiting && <span className="mr-1.5 text-xs text-muted">Pick one to go on</span>}
          {index > 0 && <Button onClick={() => setIndex(index - 1)}>Back</Button>}
          <Button
            variant="primary"
            disabled={waiting}
            onClick={() => (last ? finish() : setIndex(index + 1))}
          >
            {last ? 'Open the Dashboard' : 'Next'}
          </Button>
        </footer>
      </section>
    </div>
  );
}
