import { describe, expect, it, vi } from 'vitest';
import {
  buildRoadGraph,
  createDistanceCache,
  distanceBetween,
  shortestKm,
} from '../../src/distance/shortestPath.js';
import { exampleData } from '../support/data.js';

const graph = buildRoadGraph(exampleData().roads.roads);

describe('shortestKm on the example roads', () => {
  it('uses a direct road when it is the shortest', () => {
    expect(shortestKm(graph, 'Đồng Nai', 'Hồ Chí Minh')).toBe(35);
  });

  it('finds a route that is not the direct road: Bình Phước to Đồng Nai is 85 + 25, not 120', () => {
    expect(shortestKm(graph, 'Bình Phước', 'Đồng Nai')).toBe(110);
  });

  it('crosses many roads: Hà Nội to Hồ Chí Minh (order-0021)', () => {
    expect(shortestKm(graph, 'Hà Nội', 'Hồ Chí Minh')).toBe(1630);
  });

  it('works both ways', () => {
    expect(shortestKm(graph, 'Đồng Nai', 'Bình Phước')).toBe(110);
    expect(shortestKm(graph, 'Hồ Chí Minh', 'Hà Nội')).toBe(1630);
  });

  it('is 0 km for the same depot, even one that is not in roads.json', () => {
    expect(shortestKm(graph, 'Đà Nẵng', 'Đà Nẵng')).toBe(0);
    expect(shortestKm(graph, 'Kiên Giang', 'Kiên Giang')).toBe(0);
  });

  it('is Infinity when a depot is not in roads.json (order-0022)', () => {
    expect(shortestKm(graph, 'Kiên Giang', 'Hồ Chí Minh')).toBe(Infinity);
  });

  it('matches names through normalise()', () => {
    expect(shortestKm(graph, 'Tỉnh Đồng Nai', 'TP Hồ Chí Minh')).toBe(35);
  });
});

describe('shortestKm on a small graph', () => {
  const small = buildRoadGraph([
    { from: 'A', to: 'B', km: 10 },
    { from: 'B', to: 'C', km: 10 },
    { from: 'C', to: 'D', km: 10 },
    { from: 'A', to: 'D', km: 40 },
    { from: 'E', to: 'F', km: 5 },
  ]);

  it('prefers three short roads over one long one', () => {
    expect(shortestKm(small, 'A', 'D')).toBe(30);
  });

  it('is Infinity between two parts that no road joins', () => {
    expect(shortestKm(small, 'A', 'F')).toBe(Infinity);
  });
});

describe('distance cache: one search per pair of depots', () => {
  it('searches a pair once, whichever way round it is asked', () => {
    const search = vi.fn(shortestKm);
    const distance = createDistanceCache(graph, search);
    expect(distance('Bình Phước', 'Đồng Nai')).toBe(110);
    expect(distance('Bình Phước', 'Đồng Nai')).toBe(110);
    expect(distance('Đồng Nai', 'Bình Phước')).toBe(110);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('caches a pair with no route too', () => {
    const search = vi.fn(shortestKm);
    const distance = createDistanceCache(graph, search);
    expect(distance('Kiên Giang', 'Hồ Chí Minh')).toBe(Infinity);
    expect(distance('Hồ Chí Minh', 'Kiên Giang')).toBe(Infinity);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('treats spellings of one name as one depot', () => {
    const search = vi.fn(shortestKm);
    const distance = createDistanceCache(graph, search);
    distance('TP Hồ Chí Minh', 'Đồng Nai');
    distance('Hồ Chí Minh', 'Tỉnh Đồng Nai');
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('distanceBetween reads the roads of the data set', () => {
    expect(distanceBetween(exampleData(), 'Bình Phước', 'Đồng Nai')).toBe(110);
    expect(distanceBetween(exampleData(), 'Hà Nội', 'Hồ Chí Minh')).toBe(1630);
  });
});

describe('shortestKm with decimal road lengths', () => {
  const decimal = buildRoadGraph([
    { from: 'A', to: 'B', km: 1.1 },
    { from: 'B', to: 'C', km: 2.2 },
    { from: 'C', to: 'D', km: 0.1 },
    { from: 'D', to: 'E', km: 0.2 },
  ]);

  it('adds lengths without float noise: 1.1 + 2.2 is 3.3', () => {
    expect(shortestKm(decimal, 'A', 'C')).toBe(3.3);
  });

  it('keeps the decimals the data has: 0.1 + 0.2 is 0.3', () => {
    expect(shortestKm(decimal, 'C', 'E')).toBe(0.3);
  });
});
