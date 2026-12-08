/**
 * Shared pure randomization and question selection helpers across game modules.
 */

export function shuffleArray<T>(items: ReadonlyArray<T>): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Picks a random item from `pool` guaranteed not to match `lastKey` when `pool.length > 1`.
 */
export function pickNonRepeating<T>(
  pool: ReadonlyArray<T>,
  lastKey: string | null,
  getKey: (item: T) => string,
): T {
  if (pool.length === 0) {
    throw new Error('pickNonRepeating requires a non-empty pool');
  }
  if (pool.length === 1 || !lastKey) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const filtered = pool.filter((item) => getKey(item) !== lastKey);
  const candidates = filtered.length > 0 ? filtered : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Picks `count` unique distractor items excluding `targetKey`.
 */
export function pickDistractors<T>(
  pool: ReadonlyArray<T>,
  targetKey: string,
  count: number,
  getKey: (item: T) => string,
): T[] {
  const candidates = shuffleArray(pool.filter((item) => getKey(item) !== targetKey));
  return candidates.slice(0, count);
}
