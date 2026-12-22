// Page header: Discord's status as the chip, and showing the presence at all as the primary switch.
import { cn, PageActions, PageChip, Toggle } from '@/shared/ui';
import { ACTIVITY_SHARING_HINT, type StatusView } from '../format';
import { usePresenceView } from './usePresenceView';

const DOT: Record<StatusView['tone'], string> = {
  success: 'bg-success',
  danger: 'bg-danger',
  accent: 'bg-accent',
  neutral: 'bg-muted',
};

export function HeaderBar() {
  const { settings, update, status } = usePresenceView();
  return (
    <>
      <PageChip>
        <span
          className="inline-flex items-center gap-1.5"
          title={status.detail ?? ACTIVITY_SHARING_HINT}
        >
          <span className={cn('size-2 rounded-full', DOT[status.tone])} aria-hidden="true" />
          {status.label}
        </span>
      </PageChip>
      <PageActions
        primary={
          <span className="flex items-center gap-2.5 text-sm text-soft">
            Show on my Discord profile
            <Toggle
              checked={settings.enabled}
              onChange={(enabled) => update({ enabled })}
              label="Show on my Discord profile"
            />
          </span>
        }
      />
    </>
  );
}
