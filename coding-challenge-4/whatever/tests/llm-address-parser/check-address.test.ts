import { describe, expect, it } from 'vitest';
import { closePlaces, findPlaces, newNameOf, placeNames } from '../../llm-address-parser/check-address.js';
import type { Address, DataSet } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { neu, old } from '../support/orders.js';

const BEFORE = '2025-06-30';
const AFTER = '2025-07-07';

const find = (
  [ward, district, province]: [string | null, string | null, string | null],
  date = AFTER,
  data: DataSet = exampleData(),
) => findPlaces({ ward, district, province }, date, data);

describe('findPlaces: one place fits', () => {
  it('finds an old address and returns the names of the data', () => {
    expect(find(['p.phú cường', 'TP thủ dầu một', 'bình dương'])).toEqual([
      old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'),
    ]);
  });

  it('finds a new address after the merger', () => {
    expect(find(['Sài Gòn', null, 'Hồ Chí Minh'])).toEqual([neu('Hồ Chí Minh', 'Sài Gòn')]);
  });

  it('finds the place when the shop left out the district or the province', () => {
    const benNghe = [old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé')];
    expect(find(['Bến Nghé', null, 'Hồ Chí Minh'])).toEqual(benNghe);
    expect(find(['Bến Nghé', 'Quận 1', null])).toEqual(benNghe);
  });

  it('returns one place when an old and a new ward share a name and are the same place', () => {
    expect(find(['Bến Thành', null, 'Hồ Chí Minh'])).toEqual([neu('Hồ Chí Minh', 'Bến Thành')]);
  });
});

describe('findPlaces: nothing fits', () => {
  it('rejects a ward that is not in the data', () => {
    expect(find(['Phú Mỹ Hưng', 'Quận 7', 'Hồ Chí Minh'])).toEqual([]);
  });

  it('rejects a real ward in the wrong district or province', () => {
    expect(find(['Bến Nghé', 'Quận 7', 'Hồ Chí Minh'])).toEqual([]);
    expect(find(['Bến Nghé', 'Quận 1', 'Hà Nội'])).toEqual([]);
  });

  it('rejects a new address before the merger', () => {
    expect(find(['Sài Gòn', null, 'Hồ Chí Minh'], BEFORE)).toEqual([]);
  });

  it('never picks a ward when the shop gave none', () => {
    expect(find([null, 'Quận 1', 'Hồ Chí Minh'])).toEqual([]);
    expect(find(['  ', 'Quận 1', 'Hồ Chí Minh'])).toEqual([]);
  });
});

describe('findPlaces: several places fit', () => {
  it('returns all of them, so the shop can be asked', () => {
    const data: DataSet = {
      ...exampleData(),
      mapping: [
        ...exampleData().mapping,
        {
          old_province: 'Đồng Nai',
          old_district: 'Long Khánh',
          old_ward: 'Phú Cường',
          new_province: 'Đồng Nai',
          new_ward: 'Long Khánh',
          effective_from: '2025-07-01',
        },
      ],
    };
    const both = [old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'), old('Đồng Nai', 'Long Khánh', 'Phú Cường')];
    expect(find(['Phú Cường', null, null], AFTER, data)).toEqual(both);
    expect(find(['Phú Cường', null, null], BEFORE, data)).toEqual(both);
  });
});

describe('newNameOf', () => {
  const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');
  const name = (address: Address, date = AFTER) => newNameOf(address, date, exampleData());

  it('gives the new address of an old one after the merger', () => {
    expect(name(benNghe)).toEqual(neu('Hồ Chí Minh', 'Sài Gòn'));
    expect(name(old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'))).toEqual(neu('Hồ Chí Minh', 'Thủ Dầu Một'));
  });

  it('starts on the merger date itself', () => {
    expect(name(benNghe, '2025-06-30')).toBeNull();
    expect(name(benNghe, '2025-07-01')).not.toBeNull();
  });

  it('has nothing to add to a new address', () => {
    expect(name(neu('Hồ Chí Minh', 'Sài Gòn'))).toBeNull();
  });
});

describe('closePlaces', () => {
  const close = (ward: string | null, district: string | null, province: string | null, date = AFTER) =>
    closePlaces({ ward, district, province }, date, exampleData());
  const hangBac = old('Hà Nội', 'Hoàn Kiếm', 'Hàng Bạc');

  it('finds a misspelled address', () => {
    expect(close('Hàn Bạc', 'Hoàng Kim', 'Hà Nội')).toEqual([hangBac]);
    expect(close('Thạch Than', 'Hải Châu', 'Đà Nẵng')).toEqual([old('Đà Nẵng', 'Hải Châu', 'Thạch Thang')]);
  });

  it('finds an address with wrong or missing accents', () => {
    expect(close('Hang Bac', 'Hoan Kiem', 'Ha Noi')).toEqual([hangBac]);
    expect(close('Tân Quý', 'Quận 7', 'Hồ Chí Minh')).toEqual([old('Hồ Chí Minh', 'Quận 7', 'Tân Quy')]);
  });

  it('finds a misspelled new address, but only after the merger', () => {
    expect(close('Trấn Biênn', null, 'Đồng Nai')).toEqual([neu('Đồng Nai', 'Trấn Biên')]);
    expect(close('Trấn Biênn', null, 'Đồng Nai', BEFORE)).toEqual([]);
  });

  // After the merger both are in one new ward, but the shop must still see both names.
  it.each([BEFORE, AFTER])('returns every close place when two are equally likely (%s)', (date) => {
    expect(close('Hàng Bào', 'Hoàn Kiếm', 'Hà Nội', date)).toEqual([
      hangBac,
      old('Hà Nội', 'Hoàn Kiếm', 'Hàng Đào'),
    ]);
  });

  it('names a place once when its old and new ward share the name', () => {
    expect(close('Bến Thàn', null, 'Hồ Chí Minh')).toEqual([neu('Hồ Chí Minh', 'Bến Thành')]);
  });

  it.each([
    ['another ward', 'Hàng Gai', 'Hoàn Kiếm', 'Hà Nội'],
    ['another numbered district', 'Bến Nghé', 'Quận 4', 'Hồ Chí Minh'],
    ['another district', 'Tân Quý', 'Tân Phú', 'Hồ Chí Minh'],
    ['another real province with a close name', 'Minh An', 'Hội An', 'Quảng Ninh'],
    ['no ward', null, 'Hoàng Kim', 'Hà Nội'],
  ])('does not suggest anything for %s', (_name, ward, district, province) => {
    expect(close(ward, district, province)).toEqual([]);
  });
});

describe('placeNames', () => {
  it('lists only old addresses before the merger, and both kinds from it', () => {
    const before = placeNames('2025-06-30', exampleData());
    const after = placeNames('2025-07-01', exampleData());
    expect(before).toContain('Bến Nghé, Quận 1, Hồ Chí Minh');
    expect(before).not.toContain('Sài Gòn, Hồ Chí Minh');
    expect(after).toEqual(expect.arrayContaining([...before, 'Sài Gòn, Hồ Chí Minh']));
  });

  it('names a place once when several old wards became it', () => {
    const after = placeNames(AFTER, exampleData());
    expect(after.filter((name) => name === 'Tân Hưng, Hồ Chí Minh')).toHaveLength(1);
  });
});
