import { describe, expect, it } from 'vitest';
import { indexMapping, newProvinceOf } from '../../src/merger/mapping.js';
import { exampleData } from '../support/data.js';

const data = exampleData();

describe('indexMapping: old addresses', () => {
  const index = indexMapping(data);

  it('finds a row by its old province, district and ward', () => {
    expect(index.findOld('Bình Dương', 'Thủ Dầu Một', 'Phú Cường')).toMatchObject({
      newProvince: 'Hồ Chí Minh',
      newWard: 'Thủ Dầu Một',
    });
  });

  it('matches names through normalise()', () => {
    const plain = index.findOld('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');
    expect(plain).toMatchObject({ newProvince: 'Hồ Chí Minh', newWard: 'Sài Gòn' });
    expect(index.findOld('TP Hồ Chí Minh', 'Q.1', 'P. Bến Nghé')).toEqual(plain);
    expect(index.findOld('  thành phố hồ chí minh ', 'q 1', 'phường bến nghé')).toEqual(plain);
  });

  it('returns nothing for a ward that is not in the mapping', () => {
    expect(index.findOld('Bình Dương', 'Thuận An', 'Lái Thiêu')).toBeUndefined();
  });

  it('does not match a ward under the wrong district', () => {
    expect(index.findOld('Hồ Chí Minh', 'Quận 7', 'Bến Nghé')).toBeUndefined();
  });

  it('is built once per data set', () => {
    expect(indexMapping(data)).toBe(index);
  });
});

describe('indexMapping: new addresses and depots', () => {
  const index = indexMapping(data);

  it('finds a new address with the old province it came from as its depot', () => {
    expect(index.findNew('Hồ Chí Minh', 'Thủ Dầu Một')).toEqual({
      newProvince: 'Hồ Chí Minh',
      newWard: 'Thủ Dầu Một',
      depot: 'Bình Dương',
    });
  });

  it('finds a ward made from two old wards once, with one depot', () => {
    expect(index.findNew('Hồ Chí Minh', 'Tân Hưng')).toEqual({
      newProvince: 'Hồ Chí Minh',
      newWard: 'Tân Hưng',
      depot: 'Hồ Chí Minh',
    });
  });

  it('matches new names through normalise()', () => {
    const plain = index.findNew('Hồ Chí Minh', 'Sài Gòn');
    expect(plain).toMatchObject({ newWard: 'Sài Gòn', depot: 'Hồ Chí Minh' });
    expect(index.findNew('TP Hồ Chí Minh', 'P. Sài Gòn')).toEqual(plain);
  });

  it('does not treat an old address as a new one', () => {
    expect(index.findNew('Bình Dương', 'Phú Cường')).toBeUndefined();
  });

  it('gives old-format rows the same depot as their new address', () => {
    expect(index.findOld('Bình Dương', 'Thủ Dầu Một', 'Phú Cường')).toEqual(
      index.findNew('Hồ Chí Minh', 'Thủ Dầu Một'),
    );
  });
});

describe('newProvinceOf', () => {
  it('gives the new province of a merged old province', () => {
    expect(newProvinceOf(data, 'Bình Dương')).toBe('Hồ Chí Minh');
    expect(newProvinceOf(data, 'Quảng Nam')).toBe('Đà Nẵng');
    expect(newProvinceOf(data, 'Bình Phước')).toBe('Đồng Nai');
  });

  it('keeps a province that took others over', () => {
    expect(newProvinceOf(data, 'Hồ Chí Minh')).toBe('Hồ Chí Minh');
  });

  it('keeps the name of a province with no mapping row', () => {
    expect(newProvinceOf(data, 'Long An')).toBe('Long An');
  });

  it('matches names through normalise()', () => {
    expect(newProvinceOf(data, 'Tỉnh Bình Dương')).toBe('Hồ Chí Minh');
  });
});
