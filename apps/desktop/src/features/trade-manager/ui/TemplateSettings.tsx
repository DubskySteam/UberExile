// Settings → Trade Manager: thanks + reply templates. The character name "Leave" uses is in
// Settings → General.
import { Plus, Trash2 } from 'lucide-react';
import { useFeatureSettings } from '@/core/settings';
import { Button, Field, Input } from '@/shared/ui';
import { MAX_REPLIES, type TradeSettings, tradeSettingsOwner } from '../settings';

let nextId = 0;
const newReplyId = () => `r${Date.now().toString(36)}${(nextId++).toString(36)}`;

export function TemplateSettings() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const setReplies = (replies: TradeSettings['replies']) => update({ replies });
  const editReply = (id: string, patch: Partial<TradeSettings['replies'][number]>) =>
    setReplies(settings.replies.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3 text-sm">
      <p className="text-xs text-muted">
        Templates may use <code>{'{item}'}</code>, <code>{'{price}'}</code> and{' '}
        <code>{'{player}'}</code>. Each button click sends one whisper.
      </p>

      <Field label="Thanks message (outgoing trades)">
        {(id) => (
          <Input
            id={id}
            value={settings.thanksTemplate}
            maxLength={200}
            onChange={(e) => update({ thanksTemplate: e.target.value })}
          />
        )}
      </Field>

      <div className="flex flex-col gap-1.5">
        <span>Reply templates</span>
        {settings.replies.map((r) => (
          <div key={r.id} className="flex gap-2">
            <div className="w-32 shrink-0">
              <Input
                value={r.label}
                maxLength={40}
                aria-label="Button label"
                onChange={(e) => editReply(r.id, { label: e.target.value })}
              />
            </div>
            <Input
              className="min-w-0 flex-1"
              value={r.text}
              maxLength={200}
              aria-label="Whisper text"
              onChange={(e) => editReply(r.id, { text: e.target.value })}
            />
            <button
              type="button"
              className="rounded p-1 text-muted hover:text-danger"
              aria-label={`Remove ${r.label}`}
              onClick={() => setReplies(settings.replies.filter((x) => x.id !== r.id))}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <Button
          className="self-start px-2 py-1 text-xs"
          disabled={settings.replies.length >= MAX_REPLIES}
          onClick={() =>
            setReplies([...settings.replies, { id: newReplyId(), label: 'New', text: '' }])
          }
        >
          <Plus className="size-3.5" /> Add reply
        </Button>
      </div>
    </div>
  );
}
