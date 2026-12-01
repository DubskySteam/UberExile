// "Advanced" card: optional own Discord application id. Saved on blur / Enter and only
// when valid, so typing a long id doesn't reconnect to Discord after every digit.
import { useEffect, useState } from 'react';
import { Field, Input } from '@/shared/ui';
import { CLIENT_ID_PATTERN, DEFAULT_CLIENT_ID } from '../settings';

export function ApplicationIdField({
  value,
  onSave,
}: {
  value: string;
  onSave: (clientId: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const trimmed = text.trim();
  const valid = trimmed === '' || CLIENT_ID_PATTERN.test(trimmed);
  const commit = () => {
    if (valid && trimmed !== value) onSave(trimmed);
  };
  return (
    <Field
      label="Discord application ID (empty = UberExile)"
      hint={
        <>
          Your own application (Discord Developer Portal) shows its own name and art. Upload an art
          asset named <code>logo</code> for the large image.
        </>
      }
      error={valid ? undefined : 'Not saved: an application ID is 17-20 digits.'}
    >
      {(id) => (
        <Input
          id={id}
          className="max-w-xs min-w-0 font-mono"
          value={text}
          placeholder={DEFAULT_CLIENT_ID}
          inputMode="numeric"
          maxLength={20}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
      )}
    </Field>
  );
}
