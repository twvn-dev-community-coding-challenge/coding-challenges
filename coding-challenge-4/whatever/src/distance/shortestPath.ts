// Owner: B (Merger and Distance). AC-10: the shortest road route between two depots.
import { normalise } from '../core/normalise.js';
import type { DataSet, Road } from '../types.js';

/** Roads as an undirected graph, keyed by normalise(depot name). */
export interface RoadGraph {
  readonly neighbours: ReadonlyMap<string, ReadonlyArray<readonly [string, number]>>;
}

export function buildRoadGraph(roads: readonly Road[]): RoadGraph {
  const neighbours = new Map<string, Array<readonly [string, number]>>();
  const link = (a: string, b: string, km: number) => {
    let list = neighbours.get(a);
    if (!list) neighbours.set(a, (list = []));
    list.push([b, km]);
  };
  for (const road of roads) {
    // Roads go both ways (brief 2.5 rule 2).
    const a = normalise(road.from);
    const b = normalise(road.to);
    link(a, b, road.km);
    link(b, a, road.km);
  }
  return { neighbours };
}

/**
 * Length of the shortest route in km: 0 for the same depot, Infinity when no route joins them.
 * Dijkstra with a plain array as the queue: there are at most 63 depots.
 */
export function shortestKm(graph: RoadGraph, from: string, to: string): number {
  const start = normalise(from);
  const goal = normalise(to);
  // The same depot is 0 km, even one that roads.json does not list (brief 2.5 rules 2 and 3).
  if (start === goal) return 0;
  if (!graph.neighbours.has(start) || !graph.neighbours.has(goal)) return Infinity;

  const dist = new Map<string, number>([[start, 0]]);
  const done = new Set<string>();
  for (;;) {
    let here: string | undefined;
    let best = Infinity;
    for (const [node, d] of dist) {
      if (!done.has(node) && d < best) {
        best = d;
        here = node;
      }
    }
    if (here === undefined) return Infinity;
    if (here === goal) return roundKm(best);
    done.add(here);
    for (const [next, km] of graph.neighbours.get(here) ?? []) {
      const via = best + km;
      if (via < (dist.get(next) ?? Infinity)) dist.set(next, via);
    }
  }
}

/**
 * Adding decimal km leaves float noise (1.1 + 2.2 = 3.3000000000000003), which would flip the
 * motorbike limit, drop an extra day at a full extra_day_km, and print in distance_km.
 * Rounding to a millionth of a km removes the noise and keeps every decimal a road length has.
 */
function roundKm(km: number): number {
  return Math.round(km * 1e6) / 1e6;
}

/** Distance lookup that searches each unordered pair of depots once. */
export type DistanceLookup = (a: string, b: string) => number;

/** One graph and one pair cache per data set, built on first use. */
const lookups = new WeakMap<DataSet, DistanceLookup>();

export function createDistanceCache(
  graph: RoadGraph,
  search: typeof shortestKm = shortestKm,
): DistanceLookup {
  const known = new Map<string, number>();
  return (a, b) => {
    const x = normalise(a);
    const y = normalise(b);
    // Roads go both ways, so (a, b) and (b, a) share one entry.
    const key = x < y ? `${x}\u0001${y}` : `${y}\u0001${x}`;
    let km = known.get(key);
    if (km === undefined) {
      km = search(graph, x, y);
      known.set(key, km);
    }
    return km;
  };
}

/** Shortest km between two depots of this data set, cached per pair (brief 3.2 service design). */
export function distanceBetween(data: DataSet, a: string, b: string): number {
  let lookup = lookups.get(data);
  if (!lookup) {
    lookup = createDistanceCache(buildRoadGraph(data.roads.roads));
    lookups.set(data, lookup);
  }
  return lookup(a, b);
}
