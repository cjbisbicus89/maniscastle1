/**
 * Generador vectorial ISO/IEC 15417 Code 128 (Subconjunto B — ASCII 32..126).
 * 100% legible por pistolas láser 1D/2D USB y Bluetooth (incluye Start B, dígito verificador mod-103,
 * patrón Stop y zonas tranquilas reglamentarias de 10 módulos a izquierda y derecha).
 */

const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
];

export function sanitizeBarcodeValue(raw: string): string {
  const cleaned = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
  return cleaned || 'SIN-CODIGO';
}

export function generateCode128Svg(
  rawValue: string,
  options?: {
    barWidth?: number;
    barHeight?: number;
    showText?: boolean;
    fontSize?: number;
  },
): string {
  const text = sanitizeBarcodeValue(rawValue);
  const barWidth = options?.barWidth ?? 2.4;
  const barHeight = options?.barHeight ?? 84;
  const showText = options?.showText ?? true;
  const fontSize = options?.fontSize ?? 16;

  const START_B = 104;
  const STOP = 106;

  const codes: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) - 32;
    if (code >= 0 && code <= 94) {
      codes.push(code);
      checksum += code * (i + 1);
    }
  }
  codes.push(checksum % 103);
  codes.push(STOP);

  const quietModules = 10;
  let totalModules = quietModules * 2;
  for (const c of codes) {
    const pat = CODE128_PATTERNS[c] || '';
    for (let j = 0; j < pat.length; j++) {
      totalModules += Number(pat[j]);
    }
  }

  const width = totalModules * barWidth;
  const topPad = 8;
  const textHeight = showText ? fontSize + 14 : 10;
  const height = topPad + barHeight + textHeight;

  let cursor = quietModules * barWidth;
  const rects: string[] = [];

  for (const c of codes) {
    const pat = CODE128_PATTERNS[c] || '';
    for (let j = 0; j < pat.length; j++) {
      const w = Number(pat[j]) * barWidth;
      if (j % 2 === 0) {
        rects.push(`<rect x="${cursor}" y="${topPad}" width="${w}" height="${barHeight}" fill="#000000" />`);
      }
      cursor += w;
    }
  }

  const escapedText = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const textSvg = showText
    ? `<text x="${width / 2}" y="${topPad + barHeight + fontSize + 6}" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="${fontSize}" font-weight="800" fill="#0F172A" letter-spacing="2.8">${escapedText}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Código de barras ${escapedText}"><rect width="100%" height="100%" fill="#FFFFFF" />${rects.join('')}${textSvg}</svg>`;
}
