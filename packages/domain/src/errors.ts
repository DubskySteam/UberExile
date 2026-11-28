/** Thrown by stubs for behaviour that is not built yet, e.g. `new NotImplementedError('PoE2 map search')`. */
export class NotImplementedError extends Error {
  constructor(readonly what: string) {
    super(`Not implemented yet: ${what}`);
    this.name = 'NotImplementedError';
  }
}
