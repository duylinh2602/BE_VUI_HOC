/**
 * Fisher-Yates Shuffle-Bag deck preventing back-to-back question repeats
 * across cycles and interleaving categories when `groupBy` is provided.
 */

export interface SmartDeckOptions<T> {
  getId: (item: T) => string;
  groupBy?: (item: T) => string;
}

function fisherYatesShuffle<T>(source: ReadonlyArray<T>): T[] {
  const arr = [...source];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export class SmartDeck<T> {
  private readonly items: T[];
  private readonly getId: (item: T) => string;
  private readonly groupBy?: (item: T) => string;

  private bag: T[] = [];
  private tailIds: string[] = [];
  private lastGroup: string | null = null;

  constructor(items: ReadonlyArray<T>, options: SmartDeckOptions<T>) {
    this.items = [...items];
    this.getId = options.getId;
    this.groupBy = options.groupBy;
  }

  public get size(): number {
    return this.items.length;
  }

  public next(): T {
    if (this.items.length === 0) {
      throw new Error('[SmartDeck] Cannot draw from an empty deck');
    }

    if (this.bag.length === 0) {
      this.refill();
    }

    const picked = this.bag.shift() as T;
    const pickedId = this.getId(picked);
    this.tailIds = [...this.tailIds, pickedId].slice(-2);
    if (this.groupBy) {
      this.lastGroup = this.groupBy(picked);
    }
    return picked;
  }

  public reset(): void {
    this.bag = [];
    this.tailIds = [];
    this.lastGroup = null;
  }

  private refill(): void {
    if (this.items.length === 1) {
      this.bag = [...this.items];
      return;
    }

    const candidate = this.groupBy
      ? this.buildInterleavedCycle()
      : fisherYatesShuffle(this.items);

    // Ensure the first 2 items of the new cycle do not overlap with the last 2 items
    // of the finished cycle (when enough distinct IDs exist).
    const boundaryCount = Math.min(2, candidate.length);
    for (let slot = 0; slot < boundaryCount; slot += 1) {
      const slotId = this.getId(candidate[slot]);
      if (!this.tailIds.includes(slotId)) {
        continue;
      }

      const swapIdx = candidate.findIndex((item, idx) => {
        if (idx < boundaryCount) return false;
        const id = this.getId(item);
        if (this.tailIds.includes(id)) return false;
        if (slot === 0 && this.groupBy && this.lastGroup) {
          return this.groupBy(item) !== this.lastGroup;
        }
        return true;
      });

      const fallbackIdx =
        swapIdx !== -1
          ? swapIdx
          : candidate.findIndex(
              (item, idx) =>
                idx >= boundaryCount && !this.tailIds.includes(this.getId(item)),
            );

      if (fallbackIdx !== -1) {
        const tmp = candidate[slot];
        candidate[slot] = candidate[fallbackIdx];
        candidate[fallbackIdx] = tmp;
      }
    }

    // Also guard index 0 vs immediate previous item if total items is 2 or 3
    if (this.tailIds.length > 0 && candidate.length > 1) {
      const prevId = this.tailIds[this.tailIds.length - 1];
      if (this.getId(candidate[0]) === prevId) {
        const swapIdx = candidate.findIndex(
          (item, idx) => idx > 0 && this.getId(item) !== prevId,
        );
        if (swapIdx !== -1) {
          const tmp = candidate[0];
          candidate[0] = candidate[swapIdx];
          candidate[swapIdx] = tmp;
        }
      }
    }

    this.bag = candidate;
  }

  private buildInterleavedCycle(): T[] {
    if (!this.groupBy) {
      return fisherYatesShuffle(this.items);
    }

    const buckets = new Map<string, T[]>();
    for (const item of fisherYatesShuffle(this.items)) {
      const grp = this.groupBy(item);
      const list = buckets.get(grp);
      if (list) {
        list.push(item);
      } else {
        buckets.set(grp, [item]);
      }
    }

    let groupKeys = fisherYatesShuffle(Array.from(buckets.keys()));
    if (groupKeys.length > 1 && this.lastGroup && groupKeys[0] === this.lastGroup) {
      const swapGrpIdx = groupKeys.findIndex((g) => g !== this.lastGroup);
      if (swapGrpIdx > 0) {
        const tmp = groupKeys[0];
        groupKeys[0] = groupKeys[swapGrpIdx];
        groupKeys[swapGrpIdx] = tmp;
      }
    }

    const result: T[] = [];
    let appended = true;
    while (appended) {
      appended = false;
      for (const grp of groupKeys) {
        const list = buckets.get(grp);
        if (list && list.length > 0) {
          result.push(list.shift() as T);
          appended = true;
        }
      }
    }
    return result;
  }
}
