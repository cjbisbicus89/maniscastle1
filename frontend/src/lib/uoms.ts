export type AppLang = 'es' | 'en';

export const ALLOWED_UOM_ORDER: readonly string[] = [
  'Kg',
  'Pound',
  'Media Libra',
  'Gram',
  'Nos.',
  'Paquete',
  'Box',
  'Bulto',
  'Litre',
];

const UOM_LABELS: Record<string, { es: string; en: string }> = {
  Kg: { es: 'Kilogramo (Kg)', en: 'Kilogram (Kg)' },
  Pound: { es: 'Libra (500 g)', en: 'Pound (500 g)' },
  'Media Libra': { es: 'Media Libra (250 g)', en: 'Half Pound (250 g)' },
  Gram: { es: 'Gramo (g)', en: 'Gram (g)' },
  'Nos.': { es: 'Unidad (Und)', en: 'Unit (Pcs)' },
  Nos: { es: 'Unidad (Und)', en: 'Unit (Pcs)' },
  Unit: { es: 'Unidad (Und)', en: 'Unit (Pcs)' },
  Paquete: { es: 'Paquete / Bolsa', en: 'Pack / Bag' },
  Box: { es: 'Caja', en: 'Box' },
  Bulto: { es: 'Bulto / Saco', en: 'Sack / Bulk Bag' },
  Litre: { es: 'Litro (L)', en: 'Liter (L)' },
};

export function formatUomLabel(code: string, lang: AppLang = 'es'): string {
  const entry = UOM_LABELS[code];
  if (entry) return lang === 'en' ? entry.en : entry.es;
  return code;
}

export function filterAndSortUomCodes(codes: string[], currentValue?: string): string[] {
  const allowedSet = new Set<string>(ALLOWED_UOM_ORDER);
  const existing = new Set<string>(codes);
  const result: string[] = [];

  for (const code of ALLOWED_UOM_ORDER) {
    if (existing.has(code) || existing.size === 0) {
      result.push(code);
    }
  }

  // Conservar el valor actualmente guardado si proviene de un registro histórico
  if (currentValue && !result.includes(currentValue) && !allowedSet.has(currentValue)) {
    result.push(currentValue);
  }

  return result;
}
