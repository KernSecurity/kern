# How the scanner works

The KERN scanner inspects one address on Base mainnet (chain id 8453) and reports the permissions that address currently grants: an EIP-7702 delegation, open ERC-20 approvals and Permit2 allowances. It is read-only. It holds no keys, signs nothing and writes nothing onchain; every result is built from reads against public Base RPC endpoints, and every reported approval is re-checked against the current onchain allowance before it is returned.

![A scan running on kern.ai.id: the page reads approvals and delegations, then verifies each allowance onchain](../assets/kern-scan-progress.jpg)

A scan in progress on the website. While the passes run, the page shows the state of the read; the verdict appears when the verified result returns.

## What a scan reads

1. **Account code.** The code at the address shows whether the account is a contract and whether it delegates execution under EIP-7702. A delegated account returns its delegate contract in the `eip7702Delegate` field.
2. **ETH balance.** Returned as `ethBalance` and `balanceWei`.
3. **Approvals.** ERC-20 `Approval` events and current `allowance()` values, plus allowances held inside the Permit2 contract.

## Discovery: the registry-scan

Every scan uses one method, reported in the `method` field as `registry-scan`. It reads through base-rpc.publicnode.com and combines three passes over a fixed registry of 25 contracts: 16 widely held Base assets and 9 known spender contracts. The three passes run concurrently.

- **Log pass.** `Approval` logs for the owner on the 16 registry assets over the last 30 days (1,296,000 blocks at 2 second block times, read in chunks of 50,000 blocks). The assets are queried in groups of up to 10 contract addresses per `eth_getLogs` call, the free endpoint's cap, so the window takes 2 x 26 calls instead of 16 x 26.
- **Current-state matrix.** A direct `allowance()` check for every registry asset against every known spender: 16 x 9 pairs, read at the current block. This catches approvals whose events fall outside the log window.
- **Permit2 pass.** `Approval` logs against the Permit2 contract itself, which cover any asset routed through Permit2, plus a direct Permit2 allowance check for the registry pairs, including each allowance's expiration. Expired allowances are dropped.

A topic-filtered scan across all ERC-20 contracts is not possible on the free public endpoints: mainnet.base.org rate-limits `eth_getLogs` from the scanner host, and PublicNode requires an address filter. The registry is the boundary of the method, and the coverage section below states what that means.

The registry assets are USDC, USDbC, WETH, DAI, USDT, EURC, cbBTC, AERO, DEGEN, BRETT, VIRTUAL, TOSHI, WELL, cbETH, wstETH and AIXBT. The known spenders are Permit2, the Uniswap Universal Router, Uniswap SwapRouter02, Uniswap V2 Router02, the Aerodrome Router, 1inch v6, CoW GPv2 Settlement, the LiFi Diamond and the Balancer Vault.

An approval is flagged `unlimited` when its current allowance reaches 2^255 for a direct ERC-20 approval, or 2^150 for a Permit2 allowance. The approval list is capped at 120 entries; when the cap is hit, the response notes the truncation.

## Cache

Scan results are cached per address for 120 seconds. A repeat scan inside that window returns the cached response and still counts in the served counters. A scan after the window reads the chain again.

## Coverage, stated plainly

Registry-scan is a bounded method and the response says so. Every scan returns a `notes` array that names the RPC that served the reads and describes the coverage of that specific scan, including any log chunks that failed. Approvals on assets outside the registry, granted to spenders outside the registry, with no Permit2 involvement and with events older than the 30 day window, are not covered. The `scannedRange` field gives the exact block range read, and the `method` field names the strategy that produced the result, so a reader can judge each verdict against its own coverage. A complete captured response, notes included, is in [examples/scan-response.json](../examples/scan-response.json).
