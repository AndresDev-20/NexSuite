/** Mes en curso (AAAA-MM) en hora de Colombia. */
export const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date()).slice(0, 7);

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «diciembre de 2026». */
export const monthName = (month) => {
  const [year, value] = String(month ?? "").split("-").map(Number);
  return MONTHS[value - 1] ? `${MONTHS[value - 1]} de ${year}` : month;
};
