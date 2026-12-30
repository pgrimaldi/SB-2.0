/** The bars and the spaces of each symbol of Code 128 (ISO/IEC 15417), by its value. */
const SYMBOLS = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
  '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
  '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
  '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
  '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232'
).split(' ');
const STOP = '2331112';
/** The start of set B: letters, digits and signs. */
const START_B = 104;
const CHECKSUM = 103;
const FIRST_CHARACTER = 32;
const LAST_CHARACTER = 126;

export interface Barcode {
  /** In modules, the width of the thinnest bar. */
  readonly width: number;
  /** The bars as the path of an SVG, one unit high. */
  readonly path: string;
}

/** `null` for a text that set B cannot write. */
export function code128Of(text: string): Barcode | null {
  const characters = [...text].map((character) => character.codePointAt(0) ?? 0);
  if (!text || characters.some((code) => code < FIRST_CHARACTER || code > LAST_CHARACTER)) {
    return null;
  }
  const values = characters.map((code) => code - FIRST_CHARACTER);
  const checksum = values.reduce((sum, value, index) => sum + value * (index + 1), START_B);
  const widths = [START_B, ...values, checksum % CHECKSUM].map((value) => SYMBOLS[value]).join('');
  let width = 0;
  let path = '';
  [...(widths + STOP)].map(Number).forEach((size, index) => {
    if (index % 2 === 0) {
      path += `M${width} 0h${size}v1h-${size}z`;
    }
    width += size;
  });
  return { width, path };
}
