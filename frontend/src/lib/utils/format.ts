const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") {
    return "₹0.00";
  }
  const num = typeof amount === "number" ? amount : Number(amount);
  if (Number.isNaN(num)) {
    return String(amount);
  }
  return inrFormatter.format(num);
}

export function formatDateIst(
  value: string | Date | null | undefined
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}
