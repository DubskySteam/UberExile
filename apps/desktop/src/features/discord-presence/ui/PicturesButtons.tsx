// "Pictures and buttons" card: which picture is large, the corner picture, and the two buttons.
import {
  isPresenceUrl,
  PRESENCE_BUTTON_LABEL_MAX,
  PRESENCE_BUTTON_URL_MAX,
  PRESENCE_LINK_SITES,
  type PresenceFields,
  type PresenceImage,
  type PresenceLinkSite,
  type PresenceOwnButton,
} from '@uberexile/domain/presence';
import { type ChangeEvent, type KeyboardEvent, useEffect, useId, useState } from 'react';
import { Checkbox, Input, Segmented } from '@/shared/ui';

const PICTURES: Record<PresenceImage, string> = { game: 'Game logo', app: 'UberExile mark' };

const SITE_HELP: Record<PresenceLinkSite, string> = {
  pobb: 'Share your Path of Building export on pobb.in and paste the link.',
  ninja: 'Open your character on poe.ninja and copy the address. It shows your account name.',
  other: 'Any https link, like a stream or a guild page. Give it a label.',
};

const SITES = (Object.keys(PRESENCE_LINK_SITES) as PresenceLinkSite[]).map((value) => ({
  value,
  label: PRESENCE_LINK_SITES[value].name,
}));

/** Text saved on blur / Enter, so typing doesn't resend the presence after every key. */
function useDraft(value: string, save: (text: string) => void) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    if (text.trim() !== value) save(text.trim());
  };
  return {
    value: text,
    onChange: (e: ChangeEvent<HTMLInputElement>) => setText(e.target.value),
    onBlur: commit,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') commit();
    },
  };
}

function OwnButtonFields({
  button,
  onChange,
}: {
  button: PresenceOwnButton;
  onChange: (button: PresenceOwnButton) => void;
}) {
  const site = PRESENCE_LINK_SITES[button.site];
  const label = useDraft(button.label, (text) => onChange({ ...button, label: text }));
  const url = useDraft(button.url, (text) => onChange({ ...button, url: text }));
  const urlBad = url.value.trim() !== '' && !isPresenceUrl(url.value.trim());
  const needsLabel = button.site === 'other' && label.value.trim() === '';
  const helpId = useId();
  return (
    <div className="flex flex-col gap-2">
      <span className="flex gap-1.5">
        <Input
          size="sm"
          aria-label="Button label"
          width="w-[38%]"
          maxLength={PRESENCE_BUTTON_LABEL_MAX}
          placeholder={site.label || 'Label'}
          invalid={needsLabel}
          {...label}
        />
        <Input
          size="sm"
          aria-label="Button link"
          className="min-w-0 flex-1 font-mono"
          maxLength={PRESENCE_BUTTON_URL_MAX}
          placeholder={site.example}
          title={SITE_HELP[button.site]}
          aria-describedby={helpId}
          invalid={urlBad}
          {...url}
        />
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">Link to</span>
        <Segmented<PresenceLinkSite>
          aria-label="Link to"
          value={button.site}
          onChange={(s) => onChange({ ...button, site: s })}
          options={SITES.map((o) => ({ ...o, title: SITE_HELP[o.value] }))}
        />
      </span>
      <span id={helpId} className="sr-only">
        {SITE_HELP[button.site]}
      </span>
      {urlBad && (
        <p className="text-xs text-danger">
          Not shown: the link must start with https:// and have no spaces.
        </p>
      )}
    </div>
  );
}

export function PicturesButtons({
  show,
  onChange,
}: {
  show: PresenceFields;
  onChange: (show: PresenceFields) => void;
}) {
  const other: PresenceImage = show.largeImage === 'game' ? 'app' : 'game';
  return (
    <div className="flex flex-col gap-3 text-sm">
      <span className="flex items-center justify-between gap-3">
        <span className="text-soft">Big picture</span>
        <Segmented<PresenceImage>
          aria-label="Big picture"
          value={show.largeImage}
          onChange={(largeImage) => onChange({ ...show, largeImage })}
          options={[
            { value: 'game', label: PICTURES.game },
            { value: 'app', label: PICTURES.app },
          ]}
        />
      </span>
      <span className="flex items-center justify-between gap-3">
        <span className="text-soft">Corner</span>
        <Segmented<'on' | 'off'>
          aria-label="Corner picture"
          value={show.cornerImage ? 'on' : 'off'}
          onChange={(v) => onChange({ ...show, cornerImage: v === 'on' })}
          options={[
            { value: 'on', label: PICTURES[other] },
            { value: 'off', label: 'None' },
          ]}
        />
      </span>
      <p className="mt-1 text-[11px] tracking-[0.1em] text-muted uppercase">Buttons</p>
      <Checkbox
        size="sm"
        checked={show.websiteButton}
        onChange={(e) => onChange({ ...show, websiteButton: e.target.checked })}
        label="Visit website"
      />
      <Checkbox
        size="sm"
        checked={show.ownButton.enabled}
        onChange={(e) =>
          onChange({ ...show, ownButton: { ...show.ownButton, enabled: e.target.checked } })
        }
        label="Your own button"
      />
      {show.ownButton.enabled && (
        <OwnButtonFields
          button={show.ownButton}
          onChange={(ownButton) => onChange({ ...show, ownButton })}
        />
      )}
    </div>
  );
}
