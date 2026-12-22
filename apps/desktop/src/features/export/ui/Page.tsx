import {
  ArrowLeftRight,
  Clock,
  Copy,
  FolderOpen,
  ImageDown,
  Keyboard,
  Map as MapIcon,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { copyImage, exportFileName, revealImage, saveImage, svgToPng } from '@/core/export/main';
import { errorMessage } from '@/core/ipc';
import { useNav } from '@/core/nav';
import { useFeatureSettings } from '@/core/settings';
import { Button, Card, cn } from '@/shared/ui';
import { FILE_PREFIX } from '../exports/build';
import { ID } from '../id';
import { IMAGE_DIMENSIONS } from '../image/spec';
import { EXPORT_IDS, type ExportId, exportOwner } from '../settings';
import { ExportOptions } from './ExportOptions';
import { ImageOptions } from './ImageOptions';
import { useExportContext, useExportImage } from './use-export-image';

const EXPORTS: { id: ExportId; title: string; hint: string; icon: typeof Clock }[] = [
  { id: 'trade', title: 'Trade history', hint: 'Sales, earnings, top items', icon: ArrowLeftRight },
  { id: 'session', title: 'Session summary', hint: 'Time, runs, deaths, loot sold', icon: Clock },
  { id: 'maps', title: 'Map runs', hint: 'Runs, times, favourite maps', icon: MapIcon },
  { id: 'hotkeys', title: 'Hotkeys', hint: 'A cheat sheet of your keys', icon: Keyboard },
  { id: 'league', title: 'League recap', hint: 'A whole league in one image', icon: Trophy },
];

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string; path?: string }
  | { kind: 'error'; text: string };

/** A blob URL for the SVG; made and revoked in one effect, so a remount never shows a dead URL. */
function useSvgUrl(svg: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [svg]);
  return url;
}

export function ExportPage() {
  const [settings, updateSettings] = useFeatureSettings(exportOwner);
  const ctx = useExportContext(settings.show);
  const image = useExportImage(settings, ctx);
  const url = useSvgUrl(image.svg);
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

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[19%_1fr_26%] gap-4">
        <Card fill title="Exports" className="overflow-y-auto">
          <nav className="flex flex-col gap-2">
            {EXPORTS.map((e) => {
              const active = e.id === settings.pick;
              return (
                <button
                  key={e.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ pick: e.id })}
                  className={cn(
                    'flex items-start gap-3 rounded-md border px-3 py-2.5 text-left transition',
                    active ? 'border-accent bg-panel-2' : 'border-border hover:bg-panel-2',
                  )}
                >
                  <e.icon
                    size={18}
                    className={cn('mt-0.5 shrink-0', active ? 'text-accent' : 'text-muted')}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{e.title}</span>
                    <span className="block text-xs text-muted">{e.hint}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </Card>

        <Card
          fill
          title="Preview"
          actions={
            <span className="text-xs text-muted">
              {width} × {height}
            </span>
          }
        >
          <div className="flex h-full flex-col">
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md bg-bg/60 p-3">
              {url && (
                <img
                  src={url}
                  alt={`${image.spec.title} export preview`}
                  className="max-h-full max-w-full rounded-md shadow-lg"
                  style={{ aspectRatio: `${width} / ${height}` }}
                />
              )}
            </div>
            <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="primary"
                disabled={status.kind === 'busy'}
                onClick={() => void run('copy')}
              >
                <Copy size={16} /> Copy image
              </Button>
              <Button disabled={status.kind === 'busy'} onClick={() => void run('save')}>
                <ImageDown size={16} /> Save PNG
              </Button>
              {status.kind === 'done' && status.path && (
                <Button
                  onClick={() =>
                    status.path &&
                    void revealImage(status.path).catch((e: unknown) =>
                      setStatus({ kind: 'error', text: errorMessage(e) }),
                    )
                  }
                >
                  <FolderOpen size={16} /> Show in folder
                </Button>
              )}
              <span
                role="status"
                className={cn(
                  'min-w-0 truncate text-xs',
                  status.kind === 'error' ? 'text-danger' : 'text-muted',
                )}
              >
                {status.kind === 'done' || status.kind === 'error' ? status.text : ''}
              </span>
            </div>
          </div>
        </Card>

        <Card fill title="Options" className="overflow-y-auto">
          <div className="flex flex-col gap-4">
            <ExportOptions settings={settings} update={update} ctx={ctx} />
            <hr className="border-border" />
            <ImageOptions settings={settings} update={update} />
          </div>
        </Card>
      </div>
    </div>
  );
}
