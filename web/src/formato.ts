export const eur = (v: number, d = 2) =>
  v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }) + " €";

export const pct = (v: number, d = 1) =>
  (v * 100).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }) + " %";
