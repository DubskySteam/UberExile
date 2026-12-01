// Dev-only manual check for chat input: one click sends one chat line to the (fake) game.
import { type ChatCommand, invite, whisper } from '@uberexile/domain/chat';
import { useState } from 'react';
import { sendChat } from '@/core/input';
import { errorMessage } from '@/core/ipc';
import { Button, Card } from '@/shared/ui';

const inputClass =
  'min-w-0 flex-1 rounded border border-border bg-bg px-2 py-1 text-sm outline-none focus:border-accent';

export function DevChatCard() {
  const [name, setName] = useState('Some_Exile');
  const [text, setText] = useState('hi from UberExile');
  const [result, setResult] = useState<string | null>(null);

  const send = (build: () => ChatCommand) => async () => {
    try {
      await sendChat(build());
      setResult('sent');
    } catch (e) {
      setResult(errorMessage(e));
    }
  };

  return (
    <Card title="Chat sender">
      <div className="flex gap-2">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        <input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={send(() => whisper(name, text))}>Whisper</Button>
        <Button onClick={send(() => invite(name))}>/invite</Button>
      </div>
      {result && <p className="mt-2 text-xs text-muted">{result}</p>}
      <p className="mt-2 text-xs text-muted">
        With <code>UBEREXILE_FAKE_GAME_EXE=notepad.exe</code>, Notepad should get exactly one line
        per click and the clipboard should be unchanged afterwards.
      </p>
    </Card>
  );
}
