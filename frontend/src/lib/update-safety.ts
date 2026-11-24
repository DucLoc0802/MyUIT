const blockers = new Map<symbol, string | undefined>();
let writes = 0;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((listener) => listener());
export function subscribeUpdateSafety(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const localWriteIsPending = () => writes > 0;
export function blockUpdate(scope?: string) {
  const key = Symbol();
  blockers.set(key, scope);
  publish();
  return () => {
    if (blockers.delete(key)) publish();
  };
}
export function beginLocalWrite() {
  writes++;
  publish();
  let released = false;
  return () => {
    if (!released) {
      writes--;
      publish();
      released = true;
    }
  };
}
export function updateIsSafe(excludingScope?: string) {
  return (
    writes === 0 &&
    [...blockers.values()].every(
      (scope) => excludingScope !== undefined && scope === excludingScope,
    )
  );
}
