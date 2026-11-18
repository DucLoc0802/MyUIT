const blockers = new Set<symbol>();
let writes = 0;
export function blockUpdate() {
  const key = Symbol();
  blockers.add(key);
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
export function updateIsSafe() {
  return writes === 0 && blockers.size === 0;
}
