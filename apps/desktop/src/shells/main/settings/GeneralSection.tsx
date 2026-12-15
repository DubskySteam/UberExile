// Settings → General: game, character, theme, font, window shape, trade league.
import { GAME_IDS, GAME_LABEL, type GameId } from '@uberexile/domain';
import { useSettings } from '@/core/settings';
import { Button, Card } from '@/shared/ui';
import { LeagueSelect } from '../layout/LeagueSelect';
import { ThemePicker } from '../layout/ThemePicker';
import { CharacterNameField } from './CharacterNameField';
import { FontPicker } from './FontPicker';

export function GeneralSection() {
  const { settings, update } = useSettings();
  return (
    <>
      <Card title="Game">
        <div className="flex gap-2">
          {GAME_IDS.map((g: GameId) => (
            <Button
              key={g}
              variant={settings.game === g ? 'primary' : 'ghost'}
              onClick={() => void update({ game: g })}
            >
              {GAME_LABEL[g]}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Switches by itself when you start the other game.</p>
      </Card>

      <Card title="Character">
        <div className="grid gap-3">
          {GAME_IDS.map((g) => (
            <CharacterNameField key={g} game={g} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Optional. Counts only this character's level-ups and deaths (otherwise the first one that
          levels up), and “Leave” on trades sends /kick with it.
        </p>
      </Card>

      <Card title="Theme">
        <ThemePicker value={settings.theme} onChange={(theme) => void update({ theme })} />
      </Card>

      <Card title="Font" className="col-span-full">
        <FontPicker value={settings.font} onChange={(font) => void update({ font })} />
      </Card>

      <Card title="Window">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.lockAspectRatio}
            onChange={(e) => void update({ lockAspectRatio: e.target.checked })}
          />
          Keep the 16:9 shape when resizing
        </label>
        <p className="mt-1 text-xs text-muted">
          Resize from the corners. Turn off to drag any edge freely. Maximize and Windows snapping
          work either way.
        </p>
      </Card>

      <Card title={`Trade league (${GAME_LABEL[settings.game]})`}>
        <LeagueSelect game={settings.game} />
      </Card>
    </>
  );
}
