// The quick start's Discord step: show what you play on your Discord profile, or not. It flips the
// Discord Presence tool's own on/off setting, reached through the registry like every feature.
import { Gamepad2 } from 'lucide-react';
import type { FeatureDefinition } from '@/core/feature';
import { useFeatureSettings } from '@/core/settings';
import { ChoiceTile } from './parts';

/** The Discord Presence tool's feature id (frozen). */
export const DISCORD_FEATURE_ID = 'discord-presence';

/** The one Discord Presence setting the quick start touches; a patch leaves the others as they are. */
type PresenceToggle = { enabled: boolean };
type ToggleOwner = FeatureDefinition<PresenceToggle> & {
  settings: NonNullable<FeatureDefinition<PresenceToggle>['settings']>;
};

/** `feature` must have settings (the step list checks): its stored value has `enabled`. */
export const usePresenceToggle = (feature: FeatureDefinition) =>
  useFeatureSettings(feature as ToggleOwner);

export function DiscordStep({ feature }: { feature: FeatureDefinition }) {
  const [settings, update] = usePresenceToggle(feature);
  return (
    <div className="flex flex-col gap-5">
      <PresenceExample />
      <div role="radiogroup" aria-label="Discord" className="grid grid-cols-2 gap-3.5">
        <ChoiceTile
          className="h-32"
          checked={settings.enabled}
          onSelect={() => update({ enabled: true })}
          title="Yes, show it"
          line="Pick what it shows on the Discord Presence page."
        />
        <ChoiceTile
          className="h-32"
          checked={!settings.enabled}
          onSelect={() => update({ enabled: false })}
          title="No, keep it off"
          line="Turn it on later on that page."
        />
      </div>
    </div>
  );
}

/** A made-up example in the default layout, styled like a Discord profile. */
function PresenceExample() {
  return (
    <figure
      aria-label="Example of the Discord profile"
      className="m-0 flex flex-col gap-2.5 rounded-xl border border-border bg-panel p-4"
    >
      <figcaption className="text-[11px] font-semibold tracking-wide text-muted uppercase">
        Playing a game
      </figcaption>
      <div className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-panel-2 text-accent">
          <Gamepad2 size={28} />
        </span>
        <div className="min-w-0 text-sm leading-6">
          <p className="truncate font-semibold text-text">UberExile</p>
          <p className="truncate">The Coast · Area level 2</p>
          <p className="truncate">Witch · Level 12 · Standard</p>
          <p className="truncate text-muted">12:34 elapsed</p>
        </div>
      </div>
    </figure>
  );
}
