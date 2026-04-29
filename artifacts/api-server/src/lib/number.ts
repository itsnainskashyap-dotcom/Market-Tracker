// Decimal-safe arithmetic on string-formatted decimals using bigint scaling.
// All amounts are stored as numeric strings in the DB to avoid float drift.

const SCALE = 8; // internal scale for USDT calculations

function toScaled(value: string | number, scale = SCALE): bigint {
  const str = typeof value === "number" ? value.toString() : value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(str)) {
    throw new Error(`Invalid decimal: ${str}`);
  }
  const negative = str.startsWith("-");
  const unsigned = negative ? str.slice(1) : str;
  const [intPart, fracPart = ""] = unsigned.split(".");
  const padded = (fracPart + "0".repeat(scale)).slice(0, scale);
  const combined = `${intPart}${padded}`.replace(/^0+(?=\d)/, "");
  const big = BigInt(combined === "" ? "0" : combined);
  return negative ? -big : big;
}

function fromScaled(value: bigint, scale = SCALE): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const str = abs.toString().padStart(scale + 1, "0");
  const intPart = str.slice(0, str.length - scale);
  const fracPart = str.slice(str.length - scale).replace(/0+$/, "");
  const result = fracPart ? `${intPart}.${fracPart}` : intPart;
  return negative ? `-${result}` : result;
}

export function decimalAdd(a: string | number, b: string | number): string {
  return fromScaled(toScaled(a) + toScaled(b));
}

export function decimalSub(a: string | number, b: string | number): string {
  return fromScaled(toScaled(a) - toScaled(b));
}

export function decimalMul(
  a: string | number,
  b: string | number,
  outScale = 6,
): string {
  const scaledA = toScaled(a);
  const scaledB = toScaled(b);
  // result has scale 2*SCALE
  const product = scaledA * scaledB;
  // Divide by 10^SCALE to bring back to SCALE
  const denom = 10n ** BigInt(SCALE);
  const adjusted = product / denom;
  const full = fromScaled(adjusted);
  return roundDecimal(full, outScale);
}

export function decimalDiv(
  a: string | number,
  b: string | number,
  outScale = 6,
): string {
  const scaledA = toScaled(a);
  const scaledB = toScaled(b);
  if (scaledB === 0n) throw new Error("Division by zero");
  // Multiply numerator by 10^SCALE to maintain precision
  const numer = scaledA * 10n ** BigInt(SCALE);
  const result = numer / scaledB;
  const full = fromScaled(result);
  return roundDecimal(full, outScale);
}

export function decimalCmp(a: string | number, b: string | number): number {
  const sa = toScaled(a);
  const sb = toScaled(b);
  if (sa > sb) return 1;
  if (sa < sb) return -1;
  return 0;
}

export function decimalGte(a: string | number, b: string | number): boolean {
  return decimalCmp(a, b) >= 0;
}

export function decimalLte(a: string | number, b: string | number): boolean {
  return decimalCmp(a, b) <= 0;
}

export function decimalGt(a: string | number, b: string | number): boolean {
  return decimalCmp(a, b) > 0;
}

export function decimalLt(a: string | number, b: string | number): boolean {
  return decimalCmp(a, b) < 0;
}

export function decimalEq(a: string | number, b: string | number): boolean {
  return decimalCmp(a, b) === 0;
}

export function decimalIsZero(a: string | number): boolean {
  return toScaled(a) === 0n;
}

export function decimalIsPositive(a: string | number): boolean {
  return toScaled(a) > 0n;
}

export function roundDecimal(value: string, scale: number): string {
  if (!/^-?\d+(\.\d+)?$/.test(value)) {
    throw new Error(`Invalid decimal: ${value}`);
  }
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const [intPart, fracPart = ""] = unsigned.split(".");
  if (fracPart.length <= scale) {
    const padded = scale > 0 ? (fracPart + "0".repeat(scale)).slice(0, scale) : "";
    const result = padded ? `${intPart}.${padded}` : intPart;
    return negative ? `-${result}` : result;
  }
  // Half-up rounding on the (scale+1)th digit
  const keep = fracPart.slice(0, scale);
  const dropDigit = fracPart.charAt(scale);
  let intBig = BigInt((intPart + keep).replace(/^0+(?=\d)/, "") || "0");
  if (dropDigit >= "5") intBig += 1n;
  const intStr = intBig.toString();
  let resultIntPart: string;
  let resultFracPart: string;
  if (scale === 0) {
    resultIntPart = intStr;
    resultFracPart = "";
  } else {
    const padded = intStr.padStart(scale + 1, "0");
    resultIntPart = padded.slice(0, padded.length - scale);
    resultFracPart = padded.slice(padded.length - scale);
  }
  const result = resultFracPart
    ? `${resultIntPart}.${resultFracPart}`
    : resultIntPart;
  return negative && !decimalIsZero(result) ? `-${result}` : result;
}

export function formatDecimal(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "0";
  if (typeof value === "number") return value.toString();
  return value;
}

export function safeNumberToString(value: number): string {
  // Avoid scientific notation
  if (!Number.isFinite(value)) throw new Error(`Invalid number: ${value}`);
  return value.toFixed(8).replace(/\.?0+$/, "") || "0";
}
