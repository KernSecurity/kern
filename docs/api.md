# API

The scanner backend serves a small JSON API. It is read-only, needs no authentication and no wallet connection, and every response is `application/json`.

## GET /api/scan

Scans one address on Base mainnet and returns its current permission surface with a verdict.

### Parameters

| Name | Required | Format |
| --- | --- | --- |
| `address` | yes | A `0x` address with 40 hex characters. |

```
GET /api/scan?address=0xb4be85887d68a3dfdd5e9826a5b7744379fd34e4
```

Results are cached per address for 120 seconds; a repeat call inside that window returns the cached response.

### Response fields

| Field | Meaning |
| --- | --- |
| `address` | The scanned address. |
| `chainId` | Always 8453 (Base mainnet). |
| `isContract`, `hasCode` | Whether code exists at the address. |
| `eip7702Delegate` | The delegate contract address when an EIP-7702 delegation is active, otherwise `null`. |
| `ethBalance`, `balanceWei` | Current ETH balance, formatted and in wei. |
| `approvals` | Open approvals still live onchain. Each entry carries `token`, `tokenSymbol`, `spender`, `amount` (a string, in the asset's smallest unit), `unlimited` and `source` (`erc20` or `permit2`). Permit2 entries also carry `expiresAt`. |
| `scannedRange` | The block range read: `fromBlock`, `toBlock` and `days` (30). |
| `method` | The discovery strategy that produced the result. In production this is `registry-scan`; see [How the scanner works](scanner.md). |
| `notes` | Coverage and serving notes for this specific scan, in plain text. |
| `verdict` | The verdict object: `level`, `approvals`, `unlimited`, `permit2`, `delegation` and `summary`. Levels and rules are defined in [Verdict levels](verdicts.md). |

### Example

A real response, captured from the production backend. The address carries an active EIP-7702 delegation and an unlimited WETH approval to Permit2, so the verdict is CRITICAL. The same response is kept as a file in [examples/scan-response.json](../examples/scan-response.json).

```json
{"address": "0xb4be85887d68a3dfdd5e9826a5b7744379fd34e4", "chainId": 8453, "isContract": true, "hasCode": true, "eip7702Delegate": "0x63c0c19a282a1b52b07dd5a65b58948a07dae32b", "ethBalance": "0.003143", "balanceWei": "3143681031169179", "approvals": [{"token": "0x4200000000000000000000000000000000000006", "tokenSymbol": "WETH", "spender": "0x000000000022d473030f116ddee9f6b43ac78ba3", "amount": "115792089237316195423570985008687907853269984665640564039457584007913129639935", "unlimited": true, "source": "erc20"}], "scannedRange": {"fromBlock": 72518067, "toBlock": 73814067, "days": 30}, "method": "registry-scan", "notes": ["rpc: base-rpc.publicnode.com (mainnet.base.org eth_getLogs unavailable)", "coverage: Approval logs for 16 major Base tokens over 30 days, plus current allowance checks against 9 known spender contracts. Approvals on unlisted tokens to unlisted spenders outside the log window are not covered."], "verdict": {"level": "CRITICAL", "approvals": 1, "unlimited": 1, "permit2": 0, "delegation": true, "summary": "1 open approval, 1 unlimited, EIP-7702 delegation active."}}
```

### Errors

A malformed address is rejected before any chain read:

```
HTTP 400
{"error": "invalid_address", "message": "Expected a 0x address with 40 hex characters."}
```

Unknown paths return `404` with `{"error": "not_found"}`. A scan that fails against the RPC layer returns `502` with `{"error": "scan_failed"}` and a message describing the failure.

## GET /api/stats

Returns the backend's own counters, accumulated from the scans it has actually served and persisted across restarts, plus live chain context.

```
GET /api/stats
```

| Field | Meaning |
| --- | --- |
| `scansServed` | Scan requests served, cached responses included. |
| `freshScans` | Scans that read the chain. |
| `unlimitedFound` | Unlimited approvals found across fresh scans. |
| `delegationsFound` | Fresh scans that found an active EIP-7702 delegation. |
| `approvalsFound` | Open approvals found across fresh scans. |
| `lastScanAt` | Timestamp of the last fresh scan, or `null`. |
| `recent` | The last 8 fresh scans: `address`, verdict `level`, `unlimited` count and `at` timestamp. |
| `baseBlock` | Current Base block height at the time of the call. |
| `chainId` | Always 8453. |
| `windowDays` | The scan window, 30. |

Captured response (counters are live and grow with use):

```json
{"scansServed": 1, "freshScans": 1, "unlimitedFound": 1, "delegationsFound": 1, "approvalsFound": 1, "lastScanAt": "2026-12-22T04:03:02.067Z", "recent": [{"address": "0xb4be85887d68a3dfdd5e9826a5b7744379fd34e4", "level": "CRITICAL", "unlimited": 1, "at": "2026-12-22T04:03:02.067Z"}], "baseBlock": 73814065, "chainId": 8453, "windowDays": 30}
```

## GET /health

Returns `{"ok": true, "service": "kern-scanner"}` when the backend is up.
