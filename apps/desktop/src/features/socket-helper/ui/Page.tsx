// Socket Helper: the item (sockets, wanted colours, requirements) and the recent items
// on the left; the cheapest way as the answer and every way below. Paste item is in the header.
import { compareMethods } from '@uberexile/domain/sockets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFeatureSettings } from '@/core/settings';
import { RailLayout } from '@/shared/ui';
import { updateRecent } from '../recent';
import { type RecentItem, socketSettingsOwner } from '../settings';
import {
  type FormField,
  formForSaved,
  formFromInput,
  type RawSocketForm,
  validateSocketForm,
} from '../validate';
import { ItemPanel } from './ItemPanel';
import { MethodTable } from './MethodTable';
import { usePastePage } from './paste';
import { RecentItems } from './RecentItems';
import { WayAnswer } from './WayAnswer';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function SocketHelperPage() {
  const [settings, update] = useFeatureSettings(socketSettingsOwner);
  const [form, setForm] = useState<RawSocketForm>(() => formFromInput(settings.lastInput));
  const formRef = useRef(form);
  const pickedId = usePastePage((s) => s.pickedId);
  const result = useMemo(() => validateSocketForm(form), [form]);
  const rows = useMemo(() => (result.ok ? compareMethods(result.input) : []), [result]);
  const errors: Partial<Record<FormField, string>> = result.ok ? {} : result.errors;
  // After a restart nothing is picked yet: the recent item the page shows, if any.
  const picked =
    pickedId ?? settings.recent.find((r) => same(r.input, settings.lastInput))?.id ?? null;

  // Paste item (header) changes the saved input: show it, unless it is what the page holds.
  useEffect(() => {
    const next = formForSaved(formRef.current, settings.lastInput);
    if (!next) return;
    formRef.current = next;
    setForm(next);
  }, [settings.lastInput]);

  const change = (next: RawSocketForm) => {
    formRef.current = next;
    setForm(next);
    const checked = validateSocketForm(next);
    if (!checked.ok) return;
    update({
      lastInput: checked.input,
      recent: picked ? updateRecent(settings.recent, picked, checked.input) : settings.recent,
    });
  };
  const pick = (r: RecentItem) => {
    usePastePage.setState({ pickedId: r.id, note: null });
    update({ lastInput: r.input });
  };

  const rail = (
    <div className="flex min-h-0 min-w-0 flex-col gap-4">
      <ItemPanel form={form} errors={errors} onChange={change} />
      <RecentItems items={settings.recent} pickedId={picked} onPick={pick} />
    </div>
  );
  return (
    <RailLayout rail={rail}>
      <WayAnswer desired={result.ok ? result.input.desired : null} rows={rows} />
      {result.ok && <MethodTable rows={rows} />}
    </RailLayout>
  );
}
