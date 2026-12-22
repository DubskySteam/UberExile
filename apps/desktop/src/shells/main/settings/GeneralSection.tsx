// Settings → General: "Your setup" on top; under it the game and character on the left, and
// theme, font and window shape on the right.
import { GAME_IDS, type GameId } from '@uberexile/domain';
import type { ReactNode } from 'react';
import { useSettings } from '@/core/settings';
import { Card, Checkbox, Segmented } from '@/shared/ui';
import { LeagueSelect } from '../layout/LeagueSelect';
import { FontSelect, ThemeChips } from './Appearance';
import { CharacterNameField } from './CharacterNameField';
import { SetupCard } from './SetupCard';

const SHORT: Record<GameId, string> = { poe1: 'PoE 1', poe2: 'PoE 2' };
const LABEL = 'text-[11px] font-medium tracking-[0.1em] text-muted uppercase';
const SWITCHES = 'Switches by itself when you start the other game.';

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className={LABEL}>{label}</span>
      {children}
    </div>
  );
}

export function GeneralSection() {
  const { settings, update } = useSettings();
  return (
    <div className="flex min-h-full flex-col gap-4">
      <SetupCard />
      <div className="grid flex-1 grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-stretch gap-4">
        <Card title="Game and character">
          <div className="flex flex-col gap-4">
            <Group label="Game">
              <Segmented
                aria-label="Game"
                className="w-fit"
                value={settings.game}
                onChange={(game) => void update({ game })}
                options={GAME_IDS.map((g) => ({ value: g, label: SHORT[g], title: SWITCHES }))}
              />
            </Group>
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-3">
                {GAME_IDS.map((g) => (
                  <CharacterNameField
                    key={g}
                    game={g}
                    label={`${SHORT[g]} character`}
                    className={`[&>label]:text-[11px] [&>label]:tracking-[0.1em] [&>label]:uppercase`}
                  />
                ))}
              </div>
              <p className="text-xs text-muted">
                Optional. Counts only this character's level-ups and deaths, and Leave on a trade
                sends /kick with it.
              </p>
            </div>
            <Group label={`Trade league (${SHORT[settings.game]})`}>
              <LeagueSelect game={settings.game} />
            </Group>
          </div>
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Theme">
            <ThemeChips value={settings.theme} onChange={(theme) => void update({ theme })} />
          </Card>
          <Card title="Font">
            <FontSelect value={settings.font} onChange={(font) => void update({ font })} />
          </Card>
          <Card title="Window">
            <Checkbox
              label="Keep the 16:9 shape when resizing"
              title="Resize from the corners. Turn it off to drag any edge freely. Maximize and Windows snapping work either way."
              checked={settings.lockAspectRatio}
              onChange={(e) => void update({ lockAspectRatio: e.currentTarget.checked })}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
