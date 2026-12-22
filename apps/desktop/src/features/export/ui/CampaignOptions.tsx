// The Campaign run image's options: which finished run, what it is compared with, what it shows.
import { Select } from '@/shared/ui';
import { finishedRuns, runLabel } from '../exports/campaign';
import { Choice, Option, Sections } from './controls';
import type { Props } from './ExportOptions';

export function CampaignOptions({ settings, update, ctx }: Props) {
  const o = settings.campaign;
  const set = (patch: Partial<typeof o>) => update({ campaign: { ...o, ...patch } });
  const runs = finishedRuns(ctx);
  const picked = runs.find((e) => e.run.startedAt === o.run) ?? runs[0];
  return (
    <>
      {picked && (
        <Option label="Run">
          <Select
            size="sm"
            aria-label="Run"
            value={String(picked.run.startedAt)}
            onChange={(e) => set({ run: Number(e.currentTarget.value) })}
          >
            {runs.map((e) => (
              <option key={e.run.startedAt} value={e.run.startedAt}>
                {runLabel(e)}
              </option>
            ))}
          </Select>
        </Option>
      )}
      <Choice
        label="Compare with"
        value={o.compare}
        onChange={(compare) => set({ compare })}
        options={[
          { value: 'best', label: 'Your best run' },
          { value: 'sum', label: 'Sum of best' },
        ]}
      />
      <Sections
        label="Show"
        value={o.sections}
        onChange={(sections) => set({ sections })}
        options={[
          { value: 'totals', label: 'Totals' },
          { value: 'chart', label: 'Act chart' },
          { value: 'swings', label: 'Biggest swings' },
        ]}
      />
    </>
  );
}
