// KERN scanner backend, as deployed in production.
// HTTP API: GET /api/scan and GET /api/stats. Read-only, Base mainnet.
// Scan logic lives in ./scanlib.js; Keccak-256 in ./keccak.js.
// No keys and no writes: every call is a read against public Base RPC endpoints.

'use strict';
// KERN scanner API: GET /api/scan?address=0x...  (read-only, Base mainnet)
// Adds: per-scan verdict summary + GET /api/stats with real counters from this server.
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { scanAddress } = require('./scanlib');
const PORT = process.env.PORT || 8302;
const STATS_FILE = path.join(__dirname, 'stats.json');
const cache = new Map();
const CACHE_MS = 120000;

let stats = { scansServed: 0, freshScans: 0, unlimitedFound: 0, delegationsFound: 0, approvalsFound: 0, lastScanAt: null, recent: [] };
try { const p = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')); if (p && typeof p === 'object') stats = Object.assign(stats, p); } catch (e) {}
let saveTimer = null;
function saveStats() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; fs.writeFile(STATS_FILE, JSON.stringify(stats), () => {}); }, 400);
}

function verdictOf(d) {
  const approvals = d.approvals || [];
  const unlimited = approvals.filter(a => a.unlimited).length;
  const permit2 = approvals.filter(a => a.source === 'permit2').length;
  const delegation = d.eip7702Delegate || null;
  let level = 'LOW';
  if (delegation && unlimited > 0) level = 'CRITICAL';
  else if (unlimited > 0 || delegation) level = 'HIGH';
  else if (approvals.length > 0) level = 'MEDIUM';
  const parts = [];
  parts.push(approvals.length + ' open approval' + (approvals.length === 1 ? '' : 's'));
  if (unlimited) parts.push(unlimited + ' unlimited');
  if (permit2) parts.push(permit2 + ' via Permit2');
  if (delegation) parts.push('EIP-7702 delegation active');
  if (!approvals.length && !delegation) parts.push('nothing beyond the scanned registry');
  return { level, approvals: approvals.length, unlimited, permit2, delegation: !!delegation, summary: parts.join(', ') + '.' };
}

let blockCache = { n: null, ts: 0 };
function baseBlock() {
  if (blockCache.n && Date.now() - blockCache.ts < 20000) return Promise.resolve(blockCache.n);
  return new Promise((resolve) => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] });
    const req = https.request({ host: 'mainnet.base.org', path: '/', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }, timeout: 4000 }, (up) => {
      let s = '';
      up.on('data', c => { s += c; });
      up.on('end', () => {
        try { const n = parseInt(JSON.parse(s).result, 16); if (n > 0) { blockCache = { n, ts: Date.now() }; return resolve(n); } } catch (e) {}
        resolve(blockCache.n);
      });
    });
    req.on('error', () => resolve(blockCache.n));
    req.on('timeout', () => { req.destroy(); resolve(blockCache.n); });
    req.end(body);
  });
}

const server = http.createServer(async (req, res) => {
  const send = (code, obj) => {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(body);
  };
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') return send(200, { ok: true, service: 'kern-scanner' });
    if (url.pathname === '/api/stats') {
      const blk = await baseBlock();
      return send(200, Object.assign({}, stats, { baseBlock: blk, chainId: 8453, windowDays: 30 }));
    }
    if (url.pathname !== '/api/scan') return send(404, { error: 'not_found' });
    const address = (url.searchParams.get('address') || '').trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return send(400, { error: 'invalid_address', message: 'Expected a 0x address with 40 hex characters.' });
    const key = address.toLowerCase();
    const hit = cache.get(key);
    stats.scansServed++;
    if (hit && Date.now() - hit.ts < CACHE_MS) { saveStats(); return send(200, hit.data); }
    const data = await scanAddress(address);
    data.verdict = verdictOf(data);
    stats.freshScans++;
    stats.unlimitedFound += data.verdict.unlimited;
    stats.approvalsFound += data.verdict.approvals;
    if (data.verdict.delegation) stats.delegationsFound++;
    stats.lastScanAt = new Date().toISOString();
    stats.recent.unshift({ address: data.address, level: data.verdict.level, unlimited: data.verdict.unlimited, at: stats.lastScanAt });
    stats.recent = stats.recent.slice(0, 8);
    saveStats();
    cache.set(key, { ts: Date.now(), data });
    return send(200, data);
  } catch (e) {
    return send(502, { error: 'scan_failed', message: String(e && e.message || e) });
  }
});
server.listen(PORT, '127.0.0.1', () => console.log('kern-scanner on 127.0.0.1:' + PORT));
