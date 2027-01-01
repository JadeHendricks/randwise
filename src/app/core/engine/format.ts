/** Whole-rand text for sentences built inside the engine, such as "R 12 000". */
export function formatRand(value: number): string {
  const digits = Math.abs(Math.round(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${value < 0 ? '-' : ''}R\u00a0${digits}`;
}
