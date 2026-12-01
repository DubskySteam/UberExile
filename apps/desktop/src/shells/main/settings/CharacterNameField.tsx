// The player's character name, one app setting shared by the dashboard and the trade manager:
// the session counts only this character's level-ups and deaths (e.g. in a party), and the trade
// manager's "Leave" sends `/kick` with it.
import { useState } from 'react';
import { useSettings } from '@/core/settings';
import { Field, Input } from '@/shared/ui';
import { characterNameError } from './character-name';

export function CharacterNameField() {
  const stored = useSettings((s) => s.settings.characterName);
  const update = useSettings((s) => s.update);
  const [name, setName] = useState(stored);
  return (
    <Field
      label="Character name"
      hint="Optional. Counts only this character's level-ups (otherwise the first one that levels up), and “Leave” on trades sends /kick with it."
      error={characterNameError(name)}
    >
      {(id) => (
        <Input
          id={id}
          value={name}
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value);
            if (!characterNameError(e.target.value))
              void update({ characterName: e.target.value.trim() });
          }}
        />
      )}
    </Field>
  );
}
