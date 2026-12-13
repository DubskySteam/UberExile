// The player's character name for one game, shared by the dashboard and the trade manager: the
// session counts only this character's level-ups and deaths (e.g. in a party), and the trade
// manager's "Leave" sends `/kick` with it.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import { useState } from 'react';
import { useSettings } from '@/core/settings';
import { Field, Input } from '@/shared/ui';
import { characterNameError } from './character-name';

export function CharacterNameField({ game }: { game: GameId }) {
  const stored = useSettings((s) => s.settings.characterNames[game]);
  const names = useSettings((s) => s.settings.characterNames);
  const update = useSettings((s) => s.update);
  const [name, setName] = useState(stored);
  return (
    <Field label={`${GAME_LABEL[game]} character`} error={characterNameError(name)}>
      {(id) => (
        <Input
          id={id}
          value={name}
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value);
            if (!characterNameError(e.target.value))
              void update({ characterNames: { ...names, [game]: e.target.value.trim() } });
          }}
        />
      )}
    </Field>
  );
}
