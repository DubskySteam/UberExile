// Declarative main-window startup. Each service names the services it needs; the
// registry orders them, runs them one after another and reports progress to the boot splash.
// Adding a service = one entry in services.ts, no step counting.

export type Disposer = () => void;

export interface BootService {
  /** Unique id, also used in logs. */
  id: string;
  /** Ids that must have started successfully first. */
  after?: readonly string[];
  /** Starts the service. May return a disposer. Throwing or rejecting marks it failed. */
  // biome-ignore lint/suspicious/noConfusingVoidType: start() may return nothing, a disposer, or a promise of either.
  start(): void | Disposer | Promise<void | Disposer>;
}

export interface BootReport {
  started: string[];
  failed: { id: string; error: unknown }[];
  /** Not started because a service it needs failed or was skipped. */
  skipped: { id: string; missing: string[] }[];
  /** Stops started services in reverse order. */
  dispose(): void;
}

/** Topological order, stable by declaration order. Throws on duplicate ids, unknown deps or cycles. */
export function orderServices(services: readonly BootService[]): BootService[] {
  const byId = new Map<string, BootService>();
  for (const s of services) {
    if (byId.has(s.id)) throw new Error(`boot: duplicate service id "${s.id}"`);
    byId.set(s.id, s);
  }
  for (const s of services) {
    for (const dep of s.after ?? []) {
      if (!byId.has(dep)) throw new Error(`boot: "${s.id}" needs unknown service "${dep}"`);
    }
  }
  const ordered: BootService[] = [];
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (s: BootService, path: string[]) => {
    const st = state.get(s.id);
    if (st === 'done') return;
    if (st === 'visiting') throw new Error(`boot: dependency cycle ${[...path, s.id].join(' → ')}`);
    state.set(s.id, 'visiting');
    for (const dep of s.after ?? []) visit(byId.get(dep) as BootService, [...path, s.id]);
    state.set(s.id, 'done');
    ordered.push(s);
  };
  for (const s of services) visit(s, []);
  return ordered;
}

/**
 * Runs the services in dependency order. A failure never stops the boot: dependents of a failed
 * service are skipped, everything else still starts, so the app always renders.
 */
export async function runServices(
  services: readonly BootService[],
  onProgress: (done: number, total: number) => void = () => {},
): Promise<BootReport> {
  const ordered = orderServices(services);
  const report: BootReport = { started: [], failed: [], skipped: [], dispose: () => {} };
  const disposers: Disposer[] = [];
  const ok = new Set<string>();
  let done = 0;

  for (const s of ordered) {
    const missing = (s.after ?? []).filter((dep) => !ok.has(dep));
    if (missing.length) {
      report.skipped.push({ id: s.id, missing });
    } else {
      try {
        const dispose = await s.start();
        if (typeof dispose === 'function') disposers.push(dispose);
        ok.add(s.id);
        report.started.push(s.id);
      } catch (error) {
        report.failed.push({ id: s.id, error });
      }
    }
    onProgress(++done, ordered.length);
  }

  report.dispose = () => {
    for (const d of disposers.splice(0).reverse()) {
      try {
        d();
      } catch (e) {
        console.error('boot: dispose failed', e);
      }
    }
  };
  return report;
}
