// Decorated stash tab names: letter styles, marks and themes.

export {
  GLYPH_TEST_ITEMS,
  type GlyphTestItem,
  type GlyphTestRow,
  glyphTestRows,
  packGlyphRows,
} from './glyph-test';
export {
  CUSTOM_MARK_MAX,
  cleanCustomMark,
  isTightMark,
  MARK_IDS,
  MARKS,
  type Mark,
  type MarkId,
  mark,
  mirrorMark,
  THEMES,
  type Theme,
} from './marks';
export { composeName, NAME_MAX_LENGTH, nameLength } from './name';
export {
  type GlyphStatus,
  markStatus,
  styleStatus,
  usableMarks,
  usableStyles,
  usableThemes,
} from './status';
export {
  LETTER_STYLE_IDS,
  LETTER_STYLES,
  type LetterStyle,
  type LetterStyleId,
  letterStyle,
} from './styles';
