import { mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise } from '../../src/core/normalise.js';
import { loadData, parseMappingCsv } from '../../src/data/load.js';

const DATA = join(import.meta.dirname, '../../../data');

describe('loadData on the example folder', () => {
  const data = loadData(DATA);

  it('reads the merger and distance dates from the data', () => {
    expect(data.mergerDate).toBe('2025-07-01');
    expect(data.distanceDate).toBe('2025-09-01');
  });

  it('sorts boards oldest first', () => {
    const dates = data.fuelBoards.map((board) => board.effective_from);
    expect(dates).toEqual([...dates].sort());
    expect(data.capacityBoards[0]?.effective_from).toBe('2025-06-01');
  });

  it('indexes provinces by normalised name', () => {
    expect(data.provinceByKey.size).toBe(63);
    expect(data.provinceByKey.get(normalise('TP Hồ Chí Minh'))).toBe('Hồ Chí Minh');
  });

  it('parses every mapping row', () => {
    expect(data.mapping.length).toBeGreaterThan(0);
    expect(data.mapping[0]).toEqual({
      old_province: 'Bình Dương',
      old_district: 'Thủ Dầu Một',
      old_ward: 'Phú Cường',
      new_province: 'Hồ Chí Minh',
      new_ward: 'Thủ Dầu Một',
      effective_from: '2025-07-01',
    });
  });
});

describe('parseMappingCsv', () => {
  it('reads columns by header name and honours quotes', () => {
    const rows = parseMappingCsv(
      'new_ward,new_province,effective_from,old_ward,old_district,old_province\r\n' +
        '"A, B",X,2025-07-01,W,D,P\r\n',
    );
    expect(rows).toEqual([
      {
        old_province: 'P',
        old_district: 'D',
        old_ward: 'W',
        new_province: 'X',
        new_ward: 'A, B',
        effective_from: '2025-07-01',
      },
    ]);
  });
});

describe('loadData guards', () => {
  const withMapping = (csv: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'cc4-data-'));
    cpSync(DATA, dir, { recursive: true });
    writeFileSync(join(dir, 'mapping.csv'), csv);
    return dir;
  };
  const header = 'old_province,old_district,old_ward,new_province,new_ward,effective_from\n';

  it('fails when mapping.csv has no rows', () => {
    expect(() => loadData(withMapping(header))).toThrow(/no merger date/);
  });

  it('fails when rows disagree on the merger date', () => {
    const csv = header + 'A,B,C,D,E,2025-07-01\nA,B,F,D,G,2025-08-01\n';
    expect(() => loadData(withMapping(csv))).toThrow(/differs/);
  });

  it('reads the merger date from whatever folder it is given', () => {
    const csv = header + 'A,B,C,D,E,2026-01-01\n';
    expect(loadData(withMapping(csv)).mergerDate).toBe('2026-01-01');
  });
});
