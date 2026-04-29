export function formatMoney(amount: string | number, currency: string = "INR", maximumFractionDigits = 2) {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "0.00";
  
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits
  }).format(num);
}

export function formatCrypto(amount: string | number, symbol: string = "USDT") {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return `0.00 ${symbol}`;
  
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6
  }).format(num)} ${symbol}`;
}

export function formatDate(dateString: string) {
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(dateString));
}

export function maskString(str: string, visibleStart = 4, visibleEnd = 4) {
  if (!str || str.length <= visibleStart + visibleEnd) return str;
  return `${str.slice(0, visibleStart)}...${str.slice(-visibleEnd)}`;
}
