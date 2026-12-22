// What an export image shows, independent of size and theme. Each export builds an ImageSpec
// from its data; `renderImage` lays it out for a size and draws it as SVG.
import type { ImageSize } from '../settings';

/** A theme colour by role. */
export type Tone = 'text' | 'muted' | 'accent' | 'success' | 'danger' | 'chaos' | 'divine';

export interface TextPart {
  text: string;
  tone?: Tone;
}

/** A big number with a label. `lines` replace the value with several shorter lines. */
export interface Tile {
  label: string;
  value?: string;
  tone?: Tone;
  lines?: TextPart[];
  /** Drawn wider with an accent border (the main number). */
  hero?: boolean;
}

/** A small number + word, in a row under the tiles ("2 deaths"). */
export interface Chip {
  parts: TextPart[];
}

export interface Bar {
  /** Shown under the bar; empty for no label. */
  label: string;
  value: number;
  /** Shown above the bar; omit for none. */
  valueLabel?: string;
  tone?: 'base' | 'highlight' | 'success' | 'danger';
}

export interface ListRow {
  left: string;
  leftTone?: Tone;
  middle?: string;
  right: string;
  rightTone?: Tone;
}

export type Panel =
  | {
      kind: 'bars';
      title: string;
      bars: Bar[];
      /** Small text on the right of the title, e.g. a legend. */
      note?: TextPart[];
      /** Labels under the axis (left, middle, right) instead of one per bar. */
      axis?: [string, string, string];
    }
  | { kind: 'list'; title: string; note?: string; rows: ListRow[] }
  | { kind: 'keys'; groups: { title: string; keys: { action: string; key: string }[] }[] };

export interface ImageSpec {
  title: string;
  /** Parts joined with " · ". */
  subtitle: string[];
  tiles: Tile[];
  chips?: Chip[];
  panels: Panel[];
  /** Shown instead of the panels when there is nothing to draw. */
  empty?: string;
  /** One line about the data for the page, next to Copy image. Never drawn on the image. */
  insight?: string;
}

export const IMAGE_DIMENSIONS: Record<ImageSize, { width: number; height: number }> = {
  discord: { width: 1200, height: 675 },
  square: { width: 1080, height: 1080 },
  tall: { width: 1080, height: 1350 },
};
