// The player's character name, one app setting shared by the dashboard and the trade manager.
// Used when level-up lines are ambiguous (e.g. in a party).
import { isValidCharacterName } from '@uberexile/domain/chat';
import { useState } from 'react';
import { useSettings } from '@/core/settings';
import { Field, Input } from '@/shared/ui';

export function CharacterNameField() {
  const stored = useSettings((s) => s.settings.characterName);
  const update = useSettings((s) => s.update);
  const [name, setName] = useState(stored);
  const trimmed = name.trim();
  const invalid = trimmed !== '' && !isValidCharacterName(trimmed);
  return (
    <Field
      label="Character name (optional; otherwise the first character that levels up)"
      error={invalid ? 'Not saved: letters and _ only, no spaces.' : undefined}
    >
      {(id) => (
        <Input
          id={id}
          value={name}
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value);
            const n = e.target.value.trim();
            if (n === '' || isValidCharacterName(n)) void update({ characterName: n });
          }}
        />
      )}
    </Field>
  );
}
