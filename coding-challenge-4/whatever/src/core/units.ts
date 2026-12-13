const GRAMS_PER_KILOGRAM = 1000;

export function kilogramsToGrams(kilograms: number): number {
  return Math.round(kilograms * GRAMS_PER_KILOGRAM);
}
