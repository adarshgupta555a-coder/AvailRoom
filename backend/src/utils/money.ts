const DECIMAL_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

/**
 * Converts a decimal string or number (INR rupees) into integer paise.
 * Avoids floating-point rounding drift in financial calculations.
 */
export const toPaise = (value: string | number): number => {
  const raw = typeof value === "number" ? value.toFixed(2) : value.trim();
  if (!DECIMAL_PATTERN.test(raw)) {
    throw new Error(`Invalid monetary amount: "${String(value)}"`);
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [rupeesStr, paiseStr = ""] = unsigned.split(".");
  const paise = Number(rupeesStr) * 100 + Number(paiseStr.padEnd(2, "0"));

  return negative ? -paise : paise;
};

/**
 * Converts integer paise back to a canonical 2-decimal INR string (e.g. "1250.00").
 */
export const fromPaise = (paise: number): string => {
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`Paise must be a safe integer, received: ${paise}`);
  }

  const negative = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, "0");

  return `${negative ? "-" : ""}${rupees}.${rem}`;
};

export const sumPaise = (values: readonly number[]): number =>
  values.reduce((acc, item) => acc + item, 0);

export const subtractPaise = (left: number, right: number): number =>
  left - right;

/**
 * Computes integer paise for `units * ratePerUnit` rounded half-away-from-zero.
 */
export const multiplyUnitsByRateToPaise = (
  units: string | number,
  ratePerUnit: string | number
): number => {
  const u = typeof units === "number" ? units : Number(units);
  const r = typeof ratePerUnit === "number" ? ratePerUnit : Number(ratePerUnit);
  if (!Number.isFinite(u) || !Number.isFinite(r) || u < 0 || r < 0) {
    throw new Error("Units and rate must be non-negative finite numbers");
  }
  return Math.round(u * r * 100);
};

/**
 * Formats integer paise for INR display (e.g. "₹1,250.00").
 */
export const formatInr = (paise: number): string => {
  const amount = Number(fromPaise(paise));
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const MILLI_PATTERN = /^\d+(?:\.\d{1,3})?$/;
const RATE_PATTERN = /^\d+(?:\.\d{1,4})?$/;

/**
 * Parses a non-negative meter reading (up to 3 decimals) into integer milli-units.
 */
export const toMilliUnits = (value: string | number): number => {
  const raw = typeof value === "number" ? value.toFixed(3) : value.trim();
  if (!MILLI_PATTERN.test(raw)) {
    throw new Error(`Invalid meter reading: "${String(value)}"`);
  }
  const [wholeStr, fracStr = ""] = raw.split(".");
  return Number(wholeStr) * 1000 + Number(fracStr.padEnd(3, "0"));
};

/**
 * Formats integer milli-units into canonical 3-decimal string (e.g. "125.500").
 */
export const fromMilliUnits = (milliUnits: number): string => {
  if (!Number.isSafeInteger(milliUnits) || milliUnits < 0) {
    throw new Error(`Invalid milli-units: ${milliUnits}`);
  }
  const whole = Math.floor(milliUnits / 1000);
  const rem = String(milliUnits % 1000).padStart(3, "0");
  return `${whole}.${rem}`;
};

/**
 * Computes exact integer paise for metered utility usage plus optional fixed charge.
 */
export const computeMeteredUtilityPaise = (
  unitsConsumedMilli: number,
  unitRate: string,
  fixedCharge = "0.00"
): number => {
  const trimmedRate = unitRate.trim();
  if (!RATE_PATTERN.test(trimmedRate)) {
    throw new Error(`Invalid utility unitRate: "${unitRate}"`);
  }
  const [rateWhole, rateFrac = ""] = trimmedRate.split(".");
  const rateTenThousandths =
    Number(rateWhole) * 10000 + Number(rateFrac.padEnd(4, "0"));
  const usagePaise = Math.round(
    (unitsConsumedMilli * rateTenThousandths) / 100_000
  );
  return usagePaise + toPaise(fixedCharge);
};

/**
 * Computes daily prorated rent in integer paise using actual calendar days in the month.
 */
export const computeProratedRentPaise = (
  monthlyRent: string,
  activeDays: number,
  totalDaysInMonth: number
): number => {
  const rentPaise = toPaise(monthlyRent);
  if (activeDays <= 0 || totalDaysInMonth <= 0) return 0;
  if (activeDays >= totalDaysInMonth) return rentPaise;
  return Math.round((rentPaise * activeDays) / totalDaysInMonth);
};

/**
 * Formats an INR decimal string or paise amount in ASCII-safe INR notation for PDFs.
 */
export const formatInrAscii = (amountStr: string): string => {
  const paise = toPaise(amountStr);
  const negative = paise < 0;
  const absAmount = Math.abs(paise) / 100;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absAmount);
  return `${negative ? "-" : ""}INR ${formatted}`;
};

const SMALL_NUMBERS =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " "
  );
const TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(
  " "
);

const numberInWords = (n: number): string => {
  if (n < 20) return SMALL_NUMBERS[n]!;
  if (n < 100) {
    const rest = n % 10;
    return `${TENS[Math.floor(n / 10)]!}${rest ? `-${SMALL_NUMBERS[rest]!}` : ""}`;
  }
  const [size, name] = (
    [
      [10_000_000, "crore"],
      [100_000, "lakh"],
      [1000, "thousand"],
      [100, "hundred"],
    ] as const
  ).find(([value]) => n >= value)!;
  const rest = n % size;
  return `${numberInWords(Math.floor(n / size))} ${name}${rest ? ` ${numberInWords(rest)}` : ""}`;
};

/**
 * Spells an INR amount the way Indian receipts do, for example
 * "Rupees one lakh twenty thousand and fifty paise only".
 */
export const amountInWords = (amountStr: string): string => {
  const total = Math.abs(toPaise(amountStr));
  const paise = total % 100;
  return `Rupees ${numberInWords(Math.floor(total / 100))}${paise ? ` and ${numberInWords(paise)} paise` : ""} only`;
};
