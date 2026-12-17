// Node environment, no DOM: drives the boundary through the lifecycle React calls on an error.
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary, type ErrorBoundaryProps } from './ErrorBoundary';

function boundary(props: Partial<ErrorBoundaryProps> = {}) {
  const full: ErrorBoundaryProps = {
    children: 'page',
    fallback: (error) => `fallback: ${error.message}`,
    ...props,
  };
  const b = new ErrorBoundary(full);
  // What React does after a child throws: derive the error state, render, then report.
  const fail = (thrown: unknown) => {
    b.state = { ...b.state, ...ErrorBoundary.getDerivedStateFromError(thrown) };
    b.componentDidCatch(thrown, { componentStack: '\n    at Page' });
  };
  b.setState = (s) => {
    b.state = { ...b.state, ...(s as object) };
  };
  return { b, fail, props: full };
}

describe('ErrorBoundary', () => {
  it('renders its children until one throws, then the fallback', () => {
    const { b, fail } = boundary();
    expect(b.render()).toBe('page');
    fail(new Error('boom'));
    expect(b.render()).toBe('fallback: boom');
  });

  it('turns anything thrown into an Error and reports it with the component stack', () => {
    const onError = vi.fn();
    const { b, fail } = boundary({ onError });
    fail('a string');
    expect(b.render()).toBe('fallback: a string');
    expect(onError).toHaveBeenCalledWith(expect.any(Error), '\n    at Page');
  });

  it('shows the children again after reset', () => {
    let reset = () => {};
    const { b, fail } = boundary({
      fallback: (_e, r) => {
        reset = r;
        return 'fallback';
      },
    });
    fail(new Error('boom'));
    expect(b.render()).toBe('fallback');
    reset();
    expect(b.render()).toBe('page');
  });

  it('clears the error when the reset key changes, not before', () => {
    const { b, fail, props } = boundary({ resetKey: 'trade' });
    fail(new Error('boom'));
    expect(ErrorBoundary.getDerivedStateFromProps(props, b.state)).toBeNull();
    const next = ErrorBoundary.getDerivedStateFromProps({ ...props, resetKey: 'regex' }, b.state);
    expect(next).toEqual({ error: null, resetKey: 'regex' });
  });

  it('renders nothing for a widget-style fallback', () => {
    const { b, fail } = boundary({ fallback: () => null });
    fail(new Error('widget broke'));
    expect(b.render()).toBeNull();
  });
});
