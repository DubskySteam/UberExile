import type { ReactNode } from 'react';
import { cn } from './cn';

/** Sidebar row and category list row (Settings, Hotkeys). */
export function NavItem({
  active,
  disabled,
  disabledTitle = 'Not available for the selected game',
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  disabled?: boolean;
  disabledTitle?: string;
  onClick(): void;
  icon: ReactNode;
  label: string;
  badge?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      title={disabled ? disabledTitle : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition',
        active ? 'bg-panel-2 text-accent' : 'text-text hover:bg-panel-2',
        disabled && 'opacity-40',
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {badge}
    </button>
  );
}
