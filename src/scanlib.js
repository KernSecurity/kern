'use strict';
// KERN scanner library: read-only Base mainnet inspection of an address.
//
// Discovery strategies, in order:
//  A. "full-log-scan": ERC-20 Approval logs for the owner across ALL tokens
//     (topic-filtered eth_getLogs on mainnet.base.org). The free endpoint
//     currently rejects eth_getLogs from most IPs, so this usually falls
//     through to B.
//  B. "registry-scan": Approval logs restricted to a registry of major Base
//     tokens (address-filtered eth_getLogs on PublicNode, batched), plus
//     current-state allowance() checks for registry tokens x known spender
//     contracts, plus a Permit2 log scan (any token, Permit2 contract only).
// Every reported approval is verified against the CURRENT on-chain
// allowance before it is returned. No keys, no writes, read-only.
const { keccak256 } = require('./keccak');

const BASE_ORG = 'https://mainnet.base.org';
const PUBLICNODE = 'https://base-rpc.publicnode.com';
const CHAIN_ID = 8453;
const APPROVAL_TOPIC = '0x' + keccak256('Approval(address,address,uint256)');
const P2_APPROVAL_TOPIC = '0x' + keccak256('Approval(address,address,address,uint160,uint48)');
const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const SEL_ALLOWANCE = '0xdd62ed3e';
const SEL_P2_ALLOWANCE = '0x927da105';
const SEL_SYMBOL = '0x95d89b41';
const BLOCKS_30D = 1296000; // Base: 2 s blocks
const CHUNK = 50000;        // max block range served by PublicNode

const TOKEN_REGISTRY = [
  '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', // USDC
  '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca', // USDbC
  '0x4200000000000000000000000000000000000006', // WETH
  '0x50c5725949a6f0c72e6c4a641f24049a917db0cb', // DAI
  '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2', // USDT
  '0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42', // EURC
  '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf', // cbBTC
  '0x940181a94a35a4569e4529a3cdfb74e38fd98631', // AERO
  '0x4ed4e862860bed51a9570b96d89af5e1b0efefed', // DEGEN
  '0x532f27101965dd16442e59d40670faf5ebb142e4', // BRETT
  '0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b', // VIRTUAL
  '0xac1bd2486aaf3b5c0fc3fde868558b082a531b2b', // TOSHI
  '0xa88594d404727625a8413dfad290833d387ae78b', // WELL
  '0x2ae3f1ec7f1f5012cfeab0185bfc7aa3cf0dec22', // cbETH
  '0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452', // wstETH
  '0x4f9fd6be4a90f2620860d680c0d4d5fb53d1a825', // AIXBT
];
const SPENDER_REGISTRY = [
  PERMIT2,
  '0x6ff5693b99212da76ad316178a184ab56d299b43', // Uniswap Universal Router
  '0x2626664c2603336e57b271c5c0b26f421741e481', // Uniswap SwapRouter02
  '0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24', // Uniswap V2 Router02
  '0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43', // Aerodrome Router
  '0x111111125421ca6dc452d289314280a0f8842a65', // 1inch v6
  '0x9008d19f58aabd9ed0d60971565aa8510560ab41', // CoW GPv2 Settlement
  '0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae', // LiFi Diamond
  '0xba12222222228d8ba445958a75a0704d566bf2c8', // Balancer Vault
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let rpcId = 0;
async function rpcRaw(url, method, params, timeoutMs = 25000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }), signal: ctrl.signal });
    if (!res.ok) throw new Error('rpc http ' + res.status);
    const j = await res.json();
    if (j.error) throw new Error('rpc error: ' + (j.error.message || JSON.stringify(j.error)));
    return j.result;
  } finally { clearTimeout(t); }
}
async function rpc(url, method, params) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try { return await rpcRaw(url, method, params); }
    catch (e) { lastErr = e; await sleep(/429|rate|limit/i.test(String(e && e.message)) ? 1200 * 2 ** attempt : 500); }
  }
  throw lastErr;
}
// Batched JSON-RPC: calls = [{method, params}], returns [{ok, result|error}]
async function rpcBatch(url, calls, batchSize = 10, paceMs = 200) {
  const out = new Array(calls.length);
  for (let i = 0; i < calls.length; i += batchSize) {
    const slice = calls.slice(i, i + batchSize);
    const payload = slice.map((c, k) => ({ jsonrpc: '2.0', id: i + k, method: c.method, params: c.params }));
    let items = null, lastErr = null;
    for (let attempt = 0; attempt < 3 && !items; attempt++) {
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error('rpc http ' + res.status);
        const j = await res.json();
        if (!Array.isArray(j)) throw new Error('batch not array');
        items = j;
      } catch (e) { lastErr = e; await sleep(1000 * 2 ** attempt); }
    }
    if (!items) { slice.forEach((c, k) => { out[i + k] = { ok: false, error: String(lastErr && lastErr.message || lastErr) }; }); continue; }
    const byId = new Map(items.map(it => [it.id, it]));
    slice.forEach((c, k) => {
      const it = byId.get(i + k);
      if (!it) out[i + k] = { ok: false, error: 'missing in batch response' };
      else if (it.error) out[i + k] = { ok: false, error: String(it.error.message || it.error) };
      else out[i + k] = { ok: true, result: it.result };
    });
    if (i + batchSize < calls.length) await sleep(paceMs);
  }
  return out;
}

const padAddr = (a) => '0x' + '0'.repeat(24) + a.slice(2).toLowerCase();
const encAddr = (a) => '0'.repeat(24) + a.slice(2).toLowerCase();
const topicAddr = (topic) => ('0x' + topic.slice(26)).toLowerCase();
const hex = (n) => '0x' + n.toString(16);

function collectApprovals(logs) {
  const map = new Map();
  for (const log of logs) {
    if (!log.topics || log.topics.length < 3) continue;
    const token = (log.address || '').toLowerCase();
    const spender = topicAddr(log.topics[2]);
    const block = parseInt(log.blockNumber, 16);
    const key = token + '|' + spender;
    const prev = map.get(key);
    if (!prev || block >= prev.block) map.set(key, { token, spender, block });
  }
  return [...map.values()];
}
function collectPermit2(logs) {
  const map = new Map();
  for (const log of logs) {
    if (!log.topics || log.topics.length < 4) continue;
    const token = topicAddr(log.topics[2]);
    const spender = topicAddr(log.topics[3]);
    const block = parseInt(log.blockNumber, 16);
    const key = token + '|' + spender;
    const prev = map.get(key);
    if (!prev || block >= prev.block) map.set(key, { token, spender, block });
  }
  return [...map.values()];
}
function formatEth(wei) {
  const w = BigInt(wei);
  const whole = w / 10n ** 18n;
  const frac = (w % 10n ** 18n).toString().padStart(18, '0').slice(0, 6).replace(/0+$/g, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}
function toBig(hexStr) {
  if (!hexStr || typeof hexStr !== 'string') return 0n;
  const h = hexStr.startsWith('0x') ? hexStr.slice(2) : hexStr;
  if (!h) return 0n;
  try { return BigInt('0x' + h); } catch { return 0n; }
}
function decodeSymbol(out) {
  if (!out || out === '0x') return null;
  let sym = null;
  try {
    if (out.length >= 130) {
      const len = parseInt(out.slice(66, 130), 16);
      if (len > 0 && len <= 64) sym = Buffer.from(out.slice(130, 130 + len * 2), 'hex').toString('utf8');
    }
    if (!sym) sym = Buffer.from(out.slice(2, 66), 'hex').toString('utf8').replace(/\0+$/g, '');
    sym = (sym || '').replace(/[^\x20-\x7e]/g, '').trim();
    return sym ? sym.slice(0, 32) : null;
  } catch { return null; }
}

// Chunked log retrieval via batched eth_getLogs for ONE filter maker.
async function logsBatched(url, makeFilter, fromBlock, toBlock) {
  const calls = [];
  for (let start = fromBlock; start <= toBlock; start += CHUNK) {
    const end = Math.min(start + CHUNK - 1, toBlock);
    calls.push({ method: 'eth_getLogs', params: [makeFilter(hex(start), hex(end))] });
  }
  const results = await rpcBatch(url, calls, 20, 120);
  const logs = [];
  let complete = true;
  results.forEach((r) => {
    if (r.ok) logs.push(...r.result);
    else complete = false;
  });
  return { logs, complete };
}
// One batched pass over MANY filter makers (e.g. every registry token):
// returns an array of { logs, complete } aligned with makeFilters.
async function logsBatchedMulti(url, makeFilters, fromBlock, toBlock) {
  const calls = [];
  const owner = [];
  makeFilters.forEach((makeFilter, fi) => {
    for (let start = fromBlock; start <= toBlock; start += CHUNK) {
      const end = Math.min(start + CHUNK - 1, toBlock);
      calls.push({ method: 'eth_getLogs', params: [makeFilter(hex(start), hex(end))] });
      owner.push(fi);
    }
  });
  const results = await rpcBatch(url, calls, 20, 120);
  const per = makeFilters.map(() => ({ logs: [], complete: true }));
  results.forEach((r, i) => {
    const bucket = per[owner[i]];
    if (r.ok) bucket.logs.push(...r.result);
    else bucket.complete = false;
  });
  return per;
}

async function scanAddress(address) {
  const addr = address.toLowerCase();
  const notes = [];
  const [code, balanceHex, latestHex] = await Promise.all([
    rpc(PUBLICNODE, 'eth_getCode', [addr, 'latest']),
    rpc(PUBLICNODE, 'eth_getBalance', [addr, 'latest']),
    rpc(PUBLICNODE, 'eth_blockNumber', []),
  ]);
  const hasCode = !!code && code !== '0x';
  let eip7702Delegate = null;
  if (hasCode && code.toLowerCase().startsWith('0xef0100') && code.length === 48) {
    eip7702Delegate = ('0x' + code.slice(8)).toLowerCase();
  }
  const toBlock = parseInt(latestHex, 16);
  const fromBlock = Math.max(0, toBlock - BLOCKS_30D);
  const ownerTopic = padAddr(addr);
  const found = new Map(); // key: source|token|spender
  const addFound = (source, token, spender) => {
    const key = source + '|' + token + '|' + spender;
    if (!found.has(key)) found.set(key, { source, token, spender });
  };

  // Strategy A: full topic-only log scan on mainnet.base.org (one probe chunk).
  let method = null;
  let fullComplete = false;
  try {
    const probe = await rpcRaw(BASE_ORG, 'eth_getLogs', [{ topics: [APPROVAL_TOPIC, ownerTopic], fromBlock: hex(toBlock - CHUNK + 1), toBlock: hex(toBlock) }], 15000);
    const { logs, complete } = await logsBatched(BASE_ORG, (f, t) => ({ topics: [APPROVAL_TOPIC, ownerTopic], fromBlock: f, toBlock: t }), fromBlock, toBlock - CHUNK);
    logs.push(...probe);
    fullComplete = complete;
    for (const p of collectApprovals(logs)) addFound('erc20', p.token, p.spender);
    method = 'full-log-scan';
    notes.push('rpc: mainnet.base.org');
    if (!fullComplete) notes.push('some log chunks failed; results may be incomplete');
  } catch {
    method = 'registry-scan';
    notes.push('rpc: base-rpc.publicnode.com (mainnet.base.org eth_getLogs unavailable)');
    // Strategy B1: registry token log scan, 30 days, one batched pass.
    const regFilters = TOKEN_REGISTRY.map(token => (f, t) => ({ address: token, topics: [APPROVAL_TOPIC, ownerTopic], fromBlock: f, toBlock: t }));
    const regResults = await logsBatchedMulti(PUBLICNODE, regFilters, fromBlock, toBlock);
    let regComplete = true;
    for (const { logs, complete } of regResults) {
      if (!complete) regComplete = false;
      for (const p of collectApprovals(logs)) addFound('erc20', p.token, p.spender);
    }
    if (!regComplete) notes.push('some registry log chunks failed; results may be incomplete');
    // Strategy B2: current-state matrix, registry tokens x known spenders.
    const matrixCalls = [];
    const matrixPairs = [];
    for (const token of TOKEN_REGISTRY) for (const spender of SPENDER_REGISTRY) {
      matrixPairs.push([token, spender]);
      matrixCalls.push({ method: 'eth_call', params: [{ to: token, data: SEL_ALLOWANCE + encAddr(addr) + encAddr(spender) }, 'latest'] });
    }
    const matrixRes = await rpcBatch(PUBLICNODE, matrixCalls, 25, 120);
    matrixRes.forEach((r, i) => {
      if (r.ok && toBig(r.result) > 0n) addFound('erc20', matrixPairs[i][0], matrixPairs[i][1]);
    });
    notes.push('coverage: Approval logs for ' + TOKEN_REGISTRY.length + ' major Base tokens over 30 days, plus current allowance checks against ' + SPENDER_REGISTRY.length + ' known spender contracts. Approvals on unlisted tokens to unlisted spenders outside the log window are not covered.');
  }

  // Permit2 internal allowances: log scan on the Permit2 contract (any token).
  try {
    const { logs, complete } = await logsBatched(PUBLICNODE, (f, t) => ({ address: PERMIT2, topics: [P2_APPROVAL_TOPIC, ownerTopic], fromBlock: f, toBlock: t }), fromBlock, toBlock);
    if (!complete) notes.push('some Permit2 log chunks failed');
    for (const p of collectPermit2(logs)) addFound('permit2', p.token, p.spender);
    // Also matrix-check Permit2 allowances for registry pairs.
    const p2Calls = [];
    const p2Pairs = [];
    for (const token of TOKEN_REGISTRY) for (const spender of SPENDER_REGISTRY) {
      if (spender === PERMIT2) continue;
      p2Pairs.push([token, spender]);
      p2Calls.push({ method: 'eth_call', params: [{ to: PERMIT2, data: SEL_P2_ALLOWANCE + encAddr(addr) + encAddr(token) + encAddr(spender) }, 'latest'] });
    }
    const p2Res = await rpcBatch(PUBLICNODE, p2Calls, 25, 120);
    p2Res.forEach((r, i) => {
      if (r.ok && r.result && r.result.length >= 66 && toBig('0x' + r.result.slice(2, 66)) > 0n) addFound('permit2', p2Pairs[i][0], p2Pairs[i][1]);
    });
  } catch (e) {
    notes.push('Permit2 scan unavailable: ' + e.message);
  }

  // Verify current allowances for everything discovered.
  let pairs = [...found.values()];
  let truncated = false;
  if (pairs.length > 120) { pairs = pairs.slice(0, 120); truncated = true; }
  if (truncated) notes.push('approval list truncated at 120 entries');
  const nowSec = Math.floor(Date.now() / 1000);
  const verifyCalls = pairs.map(p => p.source === 'permit2'
    ? { method: 'eth_call', params: [{ to: PERMIT2, data: SEL_P2_ALLOWANCE + encAddr(addr) + encAddr(p.token) + encAddr(p.spender) }, 'latest'] }
    : { method: 'eth_call', params: [{ to: p.token, data: SEL_ALLOWANCE + encAddr(addr) + encAddr(p.spender) }, 'latest'] });
  const verifyRes = await rpcBatch(PUBLICNODE, verifyCalls, 25, 120);
  const rows = [];
  verifyRes.forEach((r, i) => {
    if (!r.ok || !r.result) return;
    const p = pairs[i];
    if (p.source === 'permit2') {
      if (!r.result || r.result.length < 130) return;
      const amount = toBig('0x' + r.result.slice(2, 66));
      const expiration = parseInt(r.result.slice(66, 130), 16);
      if (amount <= 0n) return;
      if (expiration !== 0 && expiration < nowSec) return;
      rows.push({ token: p.token, spender: p.spender, amount, source: 'permit2', expiresAt: expiration || null });
    } else {
      const amount = toBig(r.result);
      if (amount <= 0n) return;
      rows.push({ token: p.token, spender: p.spender, amount, source: 'erc20', expiresAt: null });
    }
  });

  const tokens = [...new Set(rows.map(r => r.token))].slice(0, 60);
  const symRes = await rpcBatch(PUBLICNODE, tokens.map(t => ({ method: 'eth_call', params: [{ to: t, data: SEL_SYMBOL }, 'latest'] })), 25, 120);
  const symbols = {};
  tokens.forEach((t, i) => { symbols[t] = symRes[i].ok ? decodeSymbol(symRes[i].result) : null; });

  const approvals = rows.map(r => ({
    token: r.token,
    tokenSymbol: symbols[r.token] || null,
    spender: r.spender,
    amount: r.amount.toString(),
    unlimited: r.source === 'permit2' ? r.amount >= (1n << 150n) : r.amount >= (1n << 255n),
    source: r.source,
    ...(r.expiresAt ? { expiresAt: r.expiresAt } : {}),
  }));

  return {
    address,
    chainId: CHAIN_ID,
    isContract: hasCode,
    hasCode,
    eip7702Delegate,
    ethBalance: formatEth(balanceHex),
    balanceWei: BigInt(balanceHex).toString(),
    approvals,
    scannedRange: { fromBlock, toBlock, days: 30 },
    method,
    notes,
  };
}

module.exports = { scanAddress, collectApprovals, collectPermit2, APPROVAL_TOPIC, P2_APPROVAL_TOPIC, PERMIT2 };
