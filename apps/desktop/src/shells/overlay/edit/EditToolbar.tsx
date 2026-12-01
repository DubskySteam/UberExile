// Edit mode banner: dims the game slightly and offers Done (Esc does the same).
export function EditToolbar({ onDone }: { onDone(): void }) {
  return (
    <div className="pointer-events-auto absolute inset-0 bg-bg/30">
      <div className="absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-md border border-accent/60 bg-panel px-3 py-1.5 text-sm text-text shadow">
        <span>Edit overlay: drag widgets, drag the corner to resize.</span>
        <button
          type="button"
          className="rounded bg-accent px-2 py-0.5 font-medium text-bg text-xs hover:bg-accent-strong"
          onClick={onDone}
        >
          Done (Esc)
        </button>
      </div>
    </div>
  );
}
