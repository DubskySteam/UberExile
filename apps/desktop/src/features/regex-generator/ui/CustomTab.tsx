import { checkPattern, escapeTerm, type TermOp } from '@uberexile/domain/regex';
import { Plus, Trash2 } from 'lucide-react';
import { Button, cn, Input, Segmented } from '@/shared/ui';
import { type CustomState, type CustomTermState, MAX_CUSTOM_TERMS } from '../settings';

const OPS: { value: TermOp; label: string; title: string }[] = [
  { value: 'and', label: 'AND', title: 'Item must match this' },
  { value: 'or', label: 'OR', title: 'Item must match at least one OR term' },
  { value: 'not', label: 'NOT', title: 'Item must not match this' },
];

const OP_BORDER: Record<TermOp, string> = {
  and: 'border-l-accent',
  or: 'border-l-divine',
  not: 'border-l-danger',
};

function newTerm(): CustomTermState {
  return { id: crypto.randomUUID(), text: '', op: 'and', regex: false };
}

function TermRow({
  term,
  autoFocus,
  onChange,
  onRemove,
  onEnter,
}: {
  term: CustomTermState;
  autoFocus: boolean;
  onChange: (t: CustomTermState) => void;
  onRemove: () => void;
  onEnter: () => void;
}) {
  const text = term.text.trim();
  const issues = text ? checkPattern(term.regex ? text : escapeTerm(text)) : [];
  return (
    <li
      className={cn(
        'flex flex-col gap-1 rounded border border-l-4 border-border bg-bg p-2 motion-safe:animate-fade-in',
        OP_BORDER[term.op],
      )}
    >
      <div className="flex items-center gap-2">
        <Segmented
          aria-label="Term operator"
          value={term.op}
          onChange={(op) => onChange({ ...term, op })}
          options={OPS}
        />
        <Input
          autoFocus={autoFocus}
          className={cn('min-w-0 flex-1', term.regex && 'font-mono')}
          placeholder={term.regex ? 'regex, e.g. -\\w-.-' : 'text, e.g. increased Movement Speed'}
          maxLength={200}
          value={term.text}
          onChange={(e) => onChange({ ...term, text: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && onEnter()}
        />
        <Button
          aria-pressed={term.regex}
          title={term.regex ? 'Typed as regex' : 'Literal text (special characters escaped)'}
          variant={term.regex ? 'primary' : 'ghost'}
          className="px-2 py-1 font-mono"
          onClick={() => onChange({ ...term, regex: !term.regex })}
        >
          .*
        </Button>
        <Button title="Remove term" aria-label="Remove term" onClick={onRemove}>
          <Trash2 size={14} />
        </Button>
      </div>
      {issues.map((i) => (
        <p
          key={i.message}
          className={cn('pl-1 text-xs', i.level === 'error' ? 'text-danger' : 'text-chaos')}
        >
          {i.level === 'error' ? 'Error: ' : 'Warning: '}
          {i.message}
        </p>
      ))}
    </li>
  );
}

export function CustomTab({
  state,
  onChange,
}: {
  state: CustomState;
  onChange: (next: CustomState) => void;
}) {
  const add = () => onChange({ terms: [...state.terms, newTerm()] });
  const set = (id: string, t: CustomTermState) =>
    onChange({ terms: state.terms.map((x) => (x.id === id ? t : x)) });
  const remove = (id: string) => onChange({ terms: state.terms.filter((x) => x.id !== id) });
  const last = state.terms.at(-1)?.id;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">
        AND terms must all match, at least one OR term must match, NOT terms must not match. Toggle{' '}
        <span className="font-mono">.*</span> to type a regex instead of plain text.
      </p>
      <ul className="flex flex-col gap-2">
        {state.terms.map((t) => (
          <TermRow
            key={t.id}
            term={t}
            autoFocus={t.id === last && t.text === ''}
            onChange={(next) => set(t.id, next)}
            onRemove={() => remove(t.id)}
            onEnter={add}
          />
        ))}
      </ul>
      <div>
        <Button variant="primary" onClick={add} disabled={state.terms.length >= MAX_CUSTOM_TERMS}>
          <Plus size={14} /> Add term
        </Button>
      </div>
    </div>
  );
}
