const blockers = new Map<symbol, string | undefined>();
let writes = 0;
export function blockUpdate(scope?: string) {
  const key = Symbol();
  blockers.set(key, scope);
  return () => {
    blockers.delete(key);
  };
}
export function beginLocalWrite() {
  writes++;
  let released = false;
  return () => {
    if (!released) {
      writes--;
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
