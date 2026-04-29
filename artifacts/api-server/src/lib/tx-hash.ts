// Canonicalize a blockchain transaction hash so that case variations of the
// same on-chain identifier always map to a single canonical key.
//
// All blockchain networks supported by USDTMarket use hex-encoded transaction
// IDs (Ethereum / BSC / Polygon / Tron / Bitcoin). Hex is case-insensitive,
// so two requests carrying `0xABC...` and `0xabc...` refer to the same on-
// chain event. Without canonicalization the DB unique constraints on
// `tx_hash` could be bypassed by simply changing the case of one character,
// allowing a single deposit to be claimed twice (or a deposit hash reused as
// a sell-order submit-tx hash).
//
// We trim whitespace and lowercase. We deliberately keep the leading `0x`
// prefix as-is (lowercased) because explorer URL patterns expect it. Any
// other, non-hex schemes (e.g. base58 Solana signatures) are not currently
// supported by the configured networks; if they are added in the future,
// extend canonicalizeTxHash with a network-aware switch.
export function canonicalizeTxHash(raw: string): string {
  return raw.trim().toLowerCase();
}
