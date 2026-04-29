import axios from "axios";
import { env } from "../lib/env";
import { logger } from "../lib/logger";

export type ChainKey =
  | "TRC20"
  | "ERC20"
  | "BEP20"
  | "POLYGON"
  | "ARBITRUM"
  | "OPTIMISM";

export interface VerifyTxInput {
  chainKey: ChainKey;
  txHash: string;
  expectedToContract: string;
  expectedReceiver: string;
  expectedAmount: string; // decimal string
  amountTolerancePercent: number;
  requiredConfirmations: number;
}

export interface VerifyTxResult {
  found: boolean;
  valid: boolean;
  reason: string | null;
  amount: string | null;
  receiver: string | null;
  sender: string | null;
  confirmations: number;
  blockNumber: string | null;
  tokenContract: string | null;
  apiKeyMissing: boolean;
  raw: unknown;
}

function normalizeAddress(addr: string | null | undefined): string {
  if (!addr) return "";
  return addr.trim().toLowerCase();
}

function withinTolerance(
  actualStr: string,
  expectedStr: string,
  tolerancePercent: number,
): boolean {
  const actual = Number.parseFloat(actualStr);
  const expected = Number.parseFloat(expectedStr);
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
  if (expected === 0) return actual === 0;
  const diff = Math.abs(actual - expected);
  const allowed = (Math.abs(expected) * tolerancePercent) / 100;
  return diff <= allowed;
}

// ---------------------------------------------------------------------------
// TRC20 (Tron) via TronGrid
// ---------------------------------------------------------------------------

async function verifyTron(input: VerifyTxInput): Promise<VerifyTxResult> {
  if (!env.trongridApiKey) {
    return {
      found: false,
      valid: false,
      reason:
        "TronGrid API key missing — admin must configure TRONGRID_API_KEY",
      amount: null,
      receiver: null,
      sender: null,
      confirmations: 0,
      blockNumber: null,
      tokenContract: null,
      apiKeyMissing: true,
      raw: null,
    };
  }
  const txHash = input.txHash.trim().replace(/^0x/, "");
  try {
    const txUrl = `https://api.trongrid.io/wallet/gettransactioninfobyid`;
    const txResp = await axios.post(
      txUrl,
      { value: txHash },
      {
        headers: { "TRON-PRO-API-KEY": env.trongridApiKey },
        timeout: 15000,
      },
    );
    const txData = txResp.data;
    if (!txData || !txData.id) {
      return {
        found: false,
        valid: false,
        reason: "Transaction not found on Tron network",
        amount: null,
        receiver: null,
        sender: null,
        confirmations: 0,
        blockNumber: null,
        tokenContract: null,
        apiKeyMissing: false,
        raw: txData ?? null,
      };
    }
    const blockNumber = txData.blockNumber as number | undefined;

    // Fetch latest block to compute confirmations
    let latestBlock = 0;
    try {
      const latestResp = await axios.post(
        "https://api.trongrid.io/wallet/getnowblock",
        {},
        {
          headers: { "TRON-PRO-API-KEY": env.trongridApiKey },
          timeout: 10000,
        },
      );
      latestBlock = latestResp.data?.block_header?.raw_data?.number ?? 0;
    } catch (err) {
      logger.warn({ err }, "Failed to fetch latest Tron block");
    }
    const confirmations = blockNumber ? Math.max(latestBlock - blockNumber, 0) : 0;

    // Iterate logs looking for TRC20 Transfer event
    const logs: Array<{
      address?: string;
      topics?: string[];
      data?: string;
    }> = txData.log ?? [];
    let parsed: {
      contract: string;
      receiver: string;
      sender: string;
      amount: string;
    } | null = null;
    for (const log of logs) {
      if (!log.topics || log.topics.length < 3) continue;
      const topic0 = log.topics[0];
      // Transfer(address,address,uint256) signature (without 0x prefix in Tron)
      if (
        topic0?.toLowerCase() !==
        "ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
      ) {
        continue;
      }
      const fromHex = log.topics[1].slice(-40);
      const toHex = log.topics[2].slice(-40);
      const valueHex = (log.data ?? "0").replace(/^0+/, "") || "0";
      const valueBig = BigInt("0x" + valueHex);
      // USDT TRC20 has 6 decimals
      const amount = (Number(valueBig) / 1e6).toString();
      const contract = "41" + (log.address ?? "").replace(/^0x/, "");
      parsed = {
        contract,
        receiver: "41" + toHex,
        sender: "41" + fromHex,
        amount,
      };
      break;
    }

    if (!parsed) {
      return {
        found: true,
        valid: false,
        reason: "No TRC20 token transfer found in this transaction",
        amount: null,
        receiver: null,
        sender: null,
        confirmations,
        blockNumber: blockNumber ? blockNumber.toString() : null,
        tokenContract: null,
        apiKeyMissing: false,
        raw: txData,
      };
    }

    const receiverNormalized = normalizeAddress(parsed.receiver);
    const expectedReceiverNormalized = normalizeAddress(input.expectedReceiver);
    const amountValid = withinTolerance(
      parsed.amount,
      input.expectedAmount,
      input.amountTolerancePercent,
    );
    const receiverMatch =
      receiverNormalized.endsWith(expectedReceiverNormalized.slice(-32)) ||
      receiverNormalized === expectedReceiverNormalized;

    let valid = true;
    let reason: string | null = null;
    if (!receiverMatch) {
      valid = false;
      reason = "Receiver address does not match the expected deposit address";
    } else if (!amountValid) {
      valid = false;
      reason = `Amount mismatch — expected ${input.expectedAmount} USDT`;
    } else if (confirmations < input.requiredConfirmations) {
      valid = false;
      reason = `Awaiting confirmations (${confirmations}/${input.requiredConfirmations})`;
    }

    return {
      found: true,
      valid,
      reason,
      amount: parsed.amount,
      receiver: parsed.receiver,
      sender: parsed.sender,
      confirmations,
      blockNumber: blockNumber ? blockNumber.toString() : null,
      tokenContract: parsed.contract,
      apiKeyMissing: false,
      raw: txData,
    };
  } catch (err) {
    logger.error({ err }, "Tron verification failed");
    return {
      found: false,
      valid: false,
      reason: "Failed to query Tron network",
      amount: null,
      receiver: null,
      sender: null,
      confirmations: 0,
      blockNumber: null,
      tokenContract: null,
      apiKeyMissing: false,
      raw: null,
    };
  }
}

// ---------------------------------------------------------------------------
// EVM verifiers via *scan APIs (Etherscan-compatible)
// ---------------------------------------------------------------------------

interface EvmConfig {
  baseUrl: string;
  apiKey: string;
  decimals: number;
  defaultRequiredConfirmations: number;
}

function evmConfigFor(chainKey: ChainKey): EvmConfig | null {
  switch (chainKey) {
    case "ERC20":
      return {
        baseUrl: "https://api.etherscan.io/api",
        apiKey: env.etherscanApiKey,
        decimals: 6,
        defaultRequiredConfirmations: 12,
      };
    case "BEP20":
      return {
        baseUrl: "https://api.bscscan.com/api",
        apiKey: env.bscscanApiKey,
        decimals: 18,
        defaultRequiredConfirmations: 15,
      };
    case "POLYGON":
      return {
        baseUrl: "https://api.polygonscan.com/api",
        apiKey: env.polygonscanApiKey,
        decimals: 6,
        defaultRequiredConfirmations: 30,
      };
    default:
      return null;
  }
}

async function verifyEvm(input: VerifyTxInput): Promise<VerifyTxResult> {
  const cfg = evmConfigFor(input.chainKey);
  if (!cfg) {
    return {
      found: false,
      valid: false,
      reason: `Unsupported EVM chain: ${input.chainKey}`,
      amount: null,
      receiver: null,
      sender: null,
      confirmations: 0,
      blockNumber: null,
      tokenContract: null,
      apiKeyMissing: false,
      raw: null,
    };
  }
  if (!cfg.apiKey) {
    return {
      found: false,
      valid: false,
      reason: `Blockchain API key missing for ${input.chainKey} — admin must configure the relevant scan API key`,
      amount: null,
      receiver: null,
      sender: null,
      confirmations: 0,
      blockNumber: null,
      tokenContract: null,
      apiKeyMissing: true,
      raw: null,
    };
  }

  try {
    const txHash = input.txHash.trim();
    const receiptResp = await axios.get(cfg.baseUrl, {
      params: {
        module: "proxy",
        action: "eth_getTransactionReceipt",
        txhash: txHash,
        apikey: cfg.apiKey,
      },
      timeout: 15000,
    });
    const receipt = receiptResp.data?.result;
    if (!receipt || !receipt.blockNumber) {
      return {
        found: false,
        valid: false,
        reason: "Transaction not found or not yet mined",
        amount: null,
        receiver: null,
        sender: null,
        confirmations: 0,
        blockNumber: null,
        tokenContract: null,
        apiKeyMissing: false,
        raw: receiptResp.data,
      };
    }
    if (receipt.status && receipt.status !== "0x1") {
      return {
        found: true,
        valid: false,
        reason: "Transaction reverted on-chain",
        amount: null,
        receiver: null,
        sender: null,
        confirmations: 0,
        blockNumber: receipt.blockNumber,
        tokenContract: null,
        apiKeyMissing: false,
        raw: receipt,
      };
    }

    const blockHex: string = receipt.blockNumber;
    const txBlock = Number.parseInt(blockHex, 16);

    // Latest block
    let latestBlock = txBlock;
    try {
      const latestResp = await axios.get(cfg.baseUrl, {
        params: {
          module: "proxy",
          action: "eth_blockNumber",
          apikey: cfg.apiKey,
        },
        timeout: 10000,
      });
      const latestHex = latestResp.data?.result as string | undefined;
      if (latestHex) latestBlock = Number.parseInt(latestHex, 16);
    } catch (err) {
      logger.warn({ err }, "Failed to fetch latest EVM block");
    }
    const confirmations = Math.max(latestBlock - txBlock, 0);

    // Find Transfer log targeting expected contract
    const logs: Array<{
      address?: string;
      topics?: string[];
      data?: string;
    }> = receipt.logs ?? [];
    const transferTopic =
      "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
    const expectedContract = normalizeAddress(input.expectedToContract);

    let parsed: {
      receiver: string;
      sender: string;
      amount: string;
      contract: string;
    } | null = null;
    for (const log of logs) {
      if (!log.topics || log.topics.length < 3) continue;
      if (log.topics[0]?.toLowerCase() !== transferTopic) continue;
      const contract = normalizeAddress(log.address);
      if (expectedContract && contract !== expectedContract) continue;
      const fromHex = log.topics[1].slice(-40).toLowerCase();
      const toHex = log.topics[2].slice(-40).toLowerCase();
      const valueHex = (log.data ?? "0x0").replace(/^0x/, "") || "0";
      const valueBig = BigInt("0x" + valueHex);
      const denom = 10n ** BigInt(cfg.decimals);
      const intPart = valueBig / denom;
      const fracPart = valueBig % denom;
      const fracStr = fracPart
        .toString()
        .padStart(cfg.decimals, "0")
        .replace(/0+$/, "");
      const amount = fracStr ? `${intPart}.${fracStr}` : intPart.toString();
      parsed = {
        receiver: "0x" + toHex,
        sender: "0x" + fromHex,
        amount,
        contract,
      };
      break;
    }

    if (!parsed) {
      return {
        found: true,
        valid: false,
        reason: "No matching token Transfer event in transaction receipt",
        amount: null,
        receiver: null,
        sender: null,
        confirmations,
        blockNumber: txBlock.toString(),
        tokenContract: null,
        apiKeyMissing: false,
        raw: receipt,
      };
    }

    const receiverMatch =
      normalizeAddress(parsed.receiver) ===
      normalizeAddress(input.expectedReceiver);
    const amountValid = withinTolerance(
      parsed.amount,
      input.expectedAmount,
      input.amountTolerancePercent,
    );

    let valid = true;
    let reason: string | null = null;
    if (!receiverMatch) {
      valid = false;
      reason = "Receiver address does not match the expected deposit address";
    } else if (!amountValid) {
      valid = false;
      reason = `Amount mismatch — expected ${input.expectedAmount} USDT`;
    } else if (confirmations < input.requiredConfirmations) {
      valid = false;
      reason = `Awaiting confirmations (${confirmations}/${input.requiredConfirmations})`;
    }

    return {
      found: true,
      valid,
      reason,
      amount: parsed.amount,
      receiver: parsed.receiver,
      sender: parsed.sender,
      confirmations,
      blockNumber: txBlock.toString(),
      tokenContract: parsed.contract,
      apiKeyMissing: false,
      raw: receipt,
    };
  } catch (err) {
    logger.error({ err, chainKey: input.chainKey }, "EVM verification failed");
    return {
      found: false,
      valid: false,
      reason: "Failed to query blockchain network",
      amount: null,
      receiver: null,
      sender: null,
      confirmations: 0,
      blockNumber: null,
      tokenContract: null,
      apiKeyMissing: false,
      raw: null,
    };
  }
}

export async function verifyTransaction(
  input: VerifyTxInput,
): Promise<VerifyTxResult> {
  if (input.chainKey === "TRC20") return verifyTron(input);
  return verifyEvm(input);
}
