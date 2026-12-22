// Export: the images on the left with the picked one's options under them; the image itself as the
// page's answer with Copy image and Save as PNG, and the options every image shares in a bar below.
import { useEffect, useState } from 'react';
import { copyImage, exportFileName, revealImage, saveImage, svgToPng } from '@/core/export/main';
import { errorMessage } from '@/core/ipc';
import { useNav } from '@/core/nav';
import { useFeatureSettings } from '@/core/settings';
import { Card, ListItem, ListRail, RailLayout } from '@/shared/ui';
import { FILE_PREFIX } from '../exports/build';
import { ID } from '../id';
import { IMAGE_DIMENSIONS } from '../image/spec';
import { EXPORT_IDS, exportOwner } from '../settings';
import { ExportOptions } from './ExportOptions';
import { ImageOptions } from './ImageOptions';
import { IMAGE_INFO, IMAGES } from './images';
import { PreviewCard, type Status } from './PreviewCard';
import { useExportContext, useExportImage } from './use-export-image';

export function ExportPage() {
  const [settings, updateSettings] = useFeatureSettings(exportOwner);
  const ctx = useExportContext(settings.show);
  const image = useExportImage(settings, ctx);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // Another page asked for one image ("Make an image" in the trade history): pick it once.
  const request = useNav((s) => s.request);
  useEffect(() => {
    if (request?.page !== ID) return;
    const pick = EXPORT_IDS.find((id) => id === request.section);
    if (pick) updateSettings({ pick });
    useNav.getState().clearRequest();
  }, [request, updateSettings]);
  // A changed option makes a new image: the last "Copied" / "Saved" line no longer applies.
  const update = (patch: Partial<typeof settings>) => {
    setStatus({ kind: 'idle' });
    updateSettings(patch);
  };
  const { width, height } = IMAGE_DIMENSIONS[settings.size];
  const picked = IMAGE_INFO[settings.pick];

  const run = async (action: 'copy' | 'save') => {
    setStatus({ kind: 'busy' });
    try {
      const png = await svgToPng(image.svg, width, height);
      if (action === 'copy') {
        await copyImage(png);
        setStatus({ kind: 'done', text: 'Copied. Paste it into Discord or anywhere else.' });
      } else {
        const path = await saveImage(exportFileName(FILE_PREFIX[settings.pick], new Date()), png);
        setStatus({ kind: 'done', text: `Saved to ${path}`, path });
      }
    } catch (e) {
      console.error(`export: ${action} failed`, e);
      setStatus({ kind: 'error', text: errorMessage(e) });
    }
  };
  const reveal = (path: string) =>
    void revealImage(path).catch((e: unknown) => {
      console.error('export: show in folder failed', e);
      setStatus({ kind: 'error', text: errorMessage(e) });
    });

  const rail = (
    <div className="flex min-h-0 flex-col gap-4">
      <ListRail aria-label="Images" title="Images" className="shrink-0 text-sm">
        {IMAGES.map((i) => (
          <ListItem
            key={i.id}
            picked={i.id === settings.pick}
            onPick={() => update({ pick: i.id })}
            leading={<i.icon size={16} className="shrink-0 text-muted" />}
            label={i.title}
            title={i.hint}
          />
        ))}
      </ListRail>
      <Card fill title="Options" className="min-h-0 flex-1">
        <div className="flex flex-col gap-3.5 text-[13px]">
          <ExportOptions settings={settings} update={update} ctx={ctx} />
        </div>
      </Card>
    </div>
  );

  return (
    <RailLayout rail={rail}>
      <PreviewCard
        image={image}
        title={picked.title}
        hint={picked.hint}
        width={width}
        height={height}
        status={status}
        onCopy={() => void run('copy')}
        onSave={() => void run('save')}
        onReveal={reveal}
      />
      <Card className="shrink-0 py-3.5">
        <ImageOptions settings={settings} update={update} />
      </Card>
    </RailLayout>
  );
}
