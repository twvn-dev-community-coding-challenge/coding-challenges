import { describe, expect, it } from 'vitest';
import { normalise } from '../../src/core/normalise.js';
import { resolveAddresses, type ResolvedPair } from '../../src/merger/convert.js';
import type { Checked, DataSet, MappingRow } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { neu, old, order } from '../support/orders.js';

const data = exampleData();

function resolved(result: Checked<ResolvedPair>): ResolvedPair {
  if (!result.ok) throw new Error(`expected addresses to resolve, got ${result.reason}`);
  return result.value;
}

const phuCuong = old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường');
const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');

describe('resolveAddresses before the merger date', () => {
  it('keeps the old addresses: locality is the district, depot is the province (order-0001)', () => {
    const { from, to } = resolved(resolveAddresses(order('2025-06-30', phuCuong, benNghe), data));
    expect(from).toEqual({
      province: 'Bình Dương',
      region: 'Nam',
      localityKey: normalise('Thủ Dầu Một'),
      depot: 'Bình Dương',
    });
    expect(to).toEqual({ province: 'Hồ Chí Minh', region: 'Nam', localityKey: '1', depot: 'Hồ Chí Minh' });
  });

  it('gives the canonical province for a prefixed name (order-0002)', () => {
    const { to } = resolved(
      resolveAddresses(order('2025-06-30', benNghe, old('TP Hồ Chí Minh', 'Q.1', 'Bến Thành')), data),
    );
    expect(to).toEqual({ province: 'Hồ Chí Minh', region: 'Nam', localityKey: '1', depot: 'Hồ Chí Minh' });
  });

  it('never reads the mapping: a ward missing from it still resolves (order-0015)', () => {
    const laiThieu = old('Bình Dương', 'Thuận An', 'Lái Thiêu');
    const result = resolveAddresses(order('2025-06-30', phuCuong, laiThieu), data);
    expect(result.ok).toBe(true);
  });

  it('ignores the ward', () => {
    const a = resolved(resolveAddresses(order('2025-06-30', phuCuong, benNghe), data));
    const b = resolved(
      resolveAddresses(order('2025-06-30', phuCuong, old('Hồ Chí Minh', 'Quận 1', 'Bến Thành')), data),
    );
    expect(b.to).toEqual(a.to);
  });

  it('resolves exactly as if there were no mapping (AC-07 rule 1, unit level)', () => {
    const noMerger: DataSet = { ...data, mergerDate: '9999-12-31' };
    const o = order('2025-06-30', phuCuong, benNghe);
    expect(resolveAddresses(o, data)).toEqual(resolveAddresses(o, noMerger));
  });
});

describe('resolveAddresses from the merger date: old-format addresses', () => {
  it('converts both addresses to their new province and ward (order-0007)', () => {
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), data));
    expect(from).toEqual({
      province: 'Hồ Chí Minh',
      region: 'Nam',
      localityKey: normalise('Thủ Dầu Một'),
      depot: 'Bình Dương',
    });
    expect(to).toEqual({
      province: 'Hồ Chí Minh',
      region: 'Nam',
      localityKey: normalise('Sài Gòn'),
      depot: 'Hồ Chí Minh',
    });
  });

  it('converts on the merger date itself, read from the data (order-0014)', () => {
    const { from } = resolved(resolveAddresses(order(data.mergerDate, phuCuong, benNghe), data));
    expect(from.province).toBe('Hồ Chí Minh');
  });

  it('matches prefixed input names', () => {
    const prefixed = old('Tỉnh Bình Dương', 'TP Thủ Dầu Một', 'P. Phú Cường');
    const a = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), data));
    const b = resolved(resolveAddresses(order('2025-07-07', prefixed, benNghe), data));
    expect(b).toEqual(a);
  });

  it('two old wards of one new ward share a locality (order-0010)', () => {
    const tanPhong = old('Hồ Chí Minh', 'Quận 7', 'Tân Phong');
    const tanQuy = old('Hồ Chí Minh', 'Quận 7', 'Tân Quy');
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', tanPhong, tanQuy), data));
    expect(from.localityKey).toBe(to.localityKey);
  });

  it('two wards of one old district get different localities (order-0009)', () => {
    const benThanh = old('Hồ Chí Minh', 'Quận 1', 'Bến Thành');
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', benNghe, benThanh), data));
    expect(from.localityKey).not.toBe(to.localityKey);
  });

  it('takes the region of the new province, not of the depot', () => {
    // The example data has no merged pair across regions, so move Quảng Nam to another one.
    const crossRegion: DataSet = { ...data, regions: { ...data.regions, 'Quảng Nam': 'Nam' } };
    const hoiAn = old('Quảng Nam', 'Hội An', 'Minh An');
    const { from } = resolved(resolveAddresses(order('2025-07-07', hoiAn, benNghe), crossRegion));
    expect(from).toMatchObject({ province: 'Đà Nẵng', region: 'Trung', depot: 'Quảng Nam' });
  });
});

describe('resolveAddresses from the merger date: new-format addresses', () => {
  it('gives the same result as the old address of the same place (order-0007 vs order-0008)', () => {
    const viaOld = resolveAddresses(order('2025-07-07', phuCuong, benNghe), data);
    const viaNew = resolveAddresses(
      order('2025-07-07', neu('Hồ Chí Minh', 'Thủ Dầu Một'), neu('Hồ Chí Minh', 'Sài Gòn')),
      data,
    );
    expect(viaNew).toEqual(viaOld);
  });

  it.each(
    data.mapping.map((r) => [`${r.old_ward}, ${r.old_province} -> ${r.new_ward}, ${r.new_province}`, r]),
  )(
    'old and new address resolve the same for every mapping row (AC-07 rule 2, unit level): %s',
    (_label, row) => {
      const viaOld = old(row.old_province, row.old_district, row.old_ward);
      const viaNew = neu(row.new_province, row.new_ward);
      expect(resolveAddresses(order(data.mergerDate, viaNew, viaNew), data)).toEqual(
        resolveAddresses(order(data.mergerDate, viaOld, viaOld), data),
      );
    },
  );

  it('accepts one order that mixes the two formats', () => {
    const mixed = resolved(
      resolveAddresses(order('2025-07-07', neu('Hồ Chí Minh', 'Thủ Dầu Một'), benNghe), data),
    );
    const allOld = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), data));
    expect(mixed).toEqual(allOld);
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
  ])('treats a district that is %s as the new format', (_label, district) => {
    const address = { province: 'Hồ Chí Minh', district, ward: 'Sài Gòn' };
    const { from } = resolved(resolveAddresses(order('2025-07-07', address, benNghe), data));
    expect(from.localityKey).toBe(normalise('Sài Gòn'));
  });
});

describe('resolveAddresses from the merger date: rejections', () => {
  const laiThieu = old('Bình Dương', 'Thuận An', 'Lái Thiêu');
  const unknownNew = neu('Hồ Chí Minh', 'Không Có');
  const reason = (r: Checked<ResolvedPair>) => (r.ok ? 'resolved' : r.reason);

  it('rejects an old-format address that is not a row of the mapping with UNKNOWN_WARD', () => {
    expect(reason(resolveAddresses(order('2025-07-07', laiThieu, benNghe), data))).toBe('UNKNOWN_WARD');
  });

  it('rejects an old-format address with no ward with UNKNOWN_WARD', () => {
    const noWard = { province: 'Hồ Chí Minh', district: 'Quận 1' };
    expect(reason(resolveAddresses(order('2025-07-07', noWard, benNghe), data))).toBe('UNKNOWN_WARD');
  });

  it('rejects an old address in a province the mapping never names with UNKNOWN_WARD', () => {
    const longAn = old('Long An', 'Tân An', 'Phường 1');
    expect(reason(resolveAddresses(order('2025-07-07', benNghe, longAn), data))).toBe('UNKNOWN_WARD');
  });

  it('rejects a new-format address that is not in the mapping with UNKNOWN_NEW_ADDRESS', () => {
    expect(reason(resolveAddresses(order('2025-07-07', unknownNew, benNghe), data))).toBe(
      'UNKNOWN_NEW_ADDRESS',
    );
  });

  it('rejects a new-format address with no ward with UNKNOWN_NEW_ADDRESS', () => {
    const noWard = { province: 'Hồ Chí Minh' };
    expect(reason(resolveAddresses(order('2025-07-07', noWard, benNghe), data))).toBe('UNKNOWN_NEW_ADDRESS');
  });

  it('rejects a retired province written in the new format with UNKNOWN_NEW_ADDRESS', () => {
    const retired = neu('Bình Dương', 'Phú Cường');
    expect(reason(resolveAddresses(order('2025-07-07', retired, benNghe), data))).toBe('UNKNOWN_NEW_ADDRESS');
  });

  it('checks from before to', () => {
    expect(reason(resolveAddresses(order('2025-07-07', unknownNew, laiThieu), data))).toBe(
      'UNKNOWN_NEW_ADDRESS',
    );
    expect(reason(resolveAddresses(order('2025-07-07', laiThieu, unknownNew), data))).toBe('UNKNOWN_WARD');
  });

  it('rejects on to when from is fine', () => {
    expect(reason(resolveAddresses(order('2025-07-07', benNghe, unknownNew), data))).toBe(
      'UNKNOWN_NEW_ADDRESS',
    );
  });
});

describe('resolveAddresses never stops the run on data names', () => {
  const reason = (r: Checked<ResolvedPair>) => (r.ok ? 'resolved' : r.reason);
  const hoiAn = old('Quảng Nam', 'Hội An', 'Minh An');
  /** The example data with the mapping rows rewritten. */
  const withMapping = (edit: (row: MappingRow) => MappingRow): DataSet => ({
    ...data,
    mapping: data.mapping.map(edit),
  });
  /** The example data with one province left out of regions.json. */
  const withoutRegion = (province: string): DataSet => ({
    ...data,
    regions: Object.fromEntries(Object.entries(data.regions).filter(([name]) => name !== province)),
  });

  it('gives the canonical province, region and depot when mapping.csv spells a province another way', () => {
    const spelled = withMapping((r) => ({
      ...r,
      old_province: `Tỉnh ${r.old_province}`,
      new_province: `TP ${r.new_province}`,
    }));
    const { from } = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), spelled));
    expect(from).toEqual({
      province: 'Hồ Chí Minh',
      region: 'Nam',
      localityKey: normalise('Thủ Dầu Một'),
      depot: 'Bình Dương',
    });
  });

  it('rejects with the mapping reasons when the new province has no region', () => {
    const noRegion = withoutRegion('Đà Nẵng');
    expect(reason(resolveAddresses(order('2025-07-07', hoiAn, benNghe), noRegion))).toBe('UNKNOWN_WARD');
    expect(reason(resolveAddresses(order('2025-07-07', neu('Đà Nẵng', 'Hội An'), benNghe), noRegion))).toBe(
      'UNKNOWN_NEW_ADDRESS',
    );
  });

  it('rejects with the mapping reasons when the new province is not in provinces.json', () => {
    const unknown = withMapping((r) =>
      r.new_province === 'Đà Nẵng' ? { ...r, new_province: 'Đà Nẵng Mới' } : r,
    );
    expect(reason(resolveAddresses(order('2025-07-07', hoiAn, benNghe), unknown))).toBe('UNKNOWN_WARD');
    expect(
      reason(resolveAddresses(order('2025-07-07', neu('Đà Nẵng Mới', 'Hội An'), benNghe), unknown)),
    ).toBe('UNKNOWN_NEW_ADDRESS');
  });

  it('rejects an unknown province before the merger with UNKNOWN_PROVINCE, from first', () => {
    const nowhere = old('Không Có', 'Quận 1', 'Bến Nghé');
    expect(reason(resolveAddresses(order('2025-06-30', nowhere, benNghe), data))).toBe('UNKNOWN_PROVINCE');
    expect(reason(resolveAddresses(order('2025-06-30', benNghe, nowhere), data))).toBe('UNKNOWN_PROVINCE');
  });

  it('rejects a province with no region before the merger with UNKNOWN_PROVINCE', () => {
    const noRegion = withoutRegion('Hồ Chí Minh');
    expect(reason(resolveAddresses(order('2025-06-30', phuCuong, benNghe), noRegion))).toBe(
      'UNKNOWN_PROVINCE',
    );
  });
});
