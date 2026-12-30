import { code128Of } from './code-128';

/** The width of each bar and space, read again from the path. */
function widthsOf(path: string, width: number): string {
  const bars = [...path.matchAll(/M(\d+) 0h(\d+)/g)].map(([, from, size]) => [+from, +size]);
  return bars
    .map(([from, size], index) => `${size}${(bars[index + 1]?.[0] ?? width) - from - size || ''}`)
    .join('');
}

describe('code128Of', () => {
  it('should write the start of set B, each character, the checksum and the stop', () => {
    const barcode = code128Of('Wikipedia')!;

    // The checksum of this text is 88, as in the example of the standard.
    expect(widthsOf(barcode.path, barcode.width)).toBe(
      [
        '211214',
        ...['311321', '142112', '241211', '142112', '111242', '112214', '141221', '142112'],
        ...['121124', '421211', '2331112'],
      ].join(''),
    );
    expect(barcode.width).toBe(11 * 11 + 13);
  });

  it.each(['', 'à'])('should give nothing for a text it cannot write: "%s"', (text) => {
    expect(code128Of(text)).toBeNull();
  });
});
