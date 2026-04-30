const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const USDT_LOGO = `${BASE}/logos/usdt.png`;
export const INR_LOGO = `${BASE}/logos/inr.png`;
export const UPI_LOGO = `${BASE}/logos/upi.png`;
export const IMPS_LOGO = `${BASE}/logos/imps.png`;
export const BRAND_LOGO = `${BASE}/logos/usdtmarket-logo.png`;

const NETWORK_LOGOS: Record<string, string> = {
  TRC20: `${BASE}/logos/tron.png`,
  ERC20: `${BASE}/logos/ethereum.png`,
  BEP20: `${BASE}/logos/bsc.png`,
  POLYGON: `${BASE}/logos/polygon.png`,
};

export function getNetworkLogo(chainKey?: string | null): string | null {
  if (!chainKey) return null;
  return NETWORK_LOGOS[chainKey.toUpperCase()] ?? null;
}

const NETWORK_BG: Record<string, string> = {
  TRC20: "bg-red-50 dark:bg-red-950/30",
  ERC20: "bg-slate-100 dark:bg-slate-800",
  BEP20: "bg-yellow-50 dark:bg-yellow-950/30",
  POLYGON: "bg-purple-50 dark:bg-purple-950/30",
};

export function getNetworkBg(chainKey?: string | null): string {
  if (!chainKey) return "bg-muted";
  return NETWORK_BG[chainKey.toUpperCase()] ?? "bg-muted";
}
