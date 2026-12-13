import { describe, expect, it } from 'vitest';
import { normalise } from '../../src/core/normalise.js';

describe('normalise', () => {
  it.each(['Quận 1', 'Q.1', 'Q. 1', 'q 1', '  quận   1 '])('"%s" is the same name as "1"', (name) => {
    expect(normalise(name)).toBe('1');
  });

  it.each([
    ['TP Hồ Chí Minh', 'Hồ Chí Minh'],
    ['Thành phố Hồ Chí Minh', 'Hồ Chí Minh'],
    ['Tỉnh Bình Dương', 'Bình Dương'],
    ['Huyện Củ Chi', 'Củ Chi'],
    ['H. Củ Chi', 'Củ Chi'],
    ['Thị xã Dĩ An', 'Dĩ An'],
    ['TX.Dĩ An', 'Dĩ An'],
    ['Thị trấn Củ Chi', 'Củ Chi'],
    ['TT Củ Chi', 'Củ Chi'],
    ['Phường Bến Nghé', 'Bến Nghé'],
    ['P.Bến Nghé', 'Bến Nghé'],
    ['Xã Tân Phú', 'Tân Phú'],
    ['X. Tân Phú', 'Tân Phú'],
  ])('drops the prefix of "%s"', (input, bare) => {
    expect(normalise(input)).toBe(normalise(bare));
  });

  it('drops only one prefix', () => {
    expect(normalise('Quận Q.1')).toBe('q.1');
  });

  it('needs a dot or a space after a prefix', () => {
    expect(normalise('Hà Nội')).toBe('hà nội');
    expect(normalise('Huế')).toBe('huế');
    expect(normalise('Phú Cường')).toBe('phú cường');
    expect(normalise('Quảng Nam')).toBe('quảng nam');
  });

  it('does not expand abbreviations', () => {
    expect(normalise('HCM')).not.toBe(normalise('Hồ Chí Minh'));
  });

  it('matches decomposed (NFD) input to NFC data', () => {
    expect(normalise('Bình Dương'.normalize('NFD'))).toBe(normalise('Bình Dương'));
    expect(normalise('Quận 1'.normalize('NFD'))).toBe('1');
  });

  it('keeps a name that is only a prefix', () => {
    expect(normalise('Q.')).toBe('q.');
  });
});
