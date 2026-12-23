# Methodology

How one KERN review is computed, step by step, as the production code in [src/](../src/) actually runs it. This document describes the scanner backend (`scanner.js` and `scanlib.js`). Where a step has a limit, the limit is stated here and repeated in the `notes` field of the scan response itself.

## Step 0: validation and cache

The API accepts one input, an address. Anything that is not a `0x` prefix followed by 40 hex characters is rejected with a 400 error before any chain read happens. Results are cached per address for 120 seconds: a repeat request inside that window returns the cached response and counts as a served scan, but not as a fresh one.

## Step 1: account reads

Three reads run in parallel against the Base RPC endpoint (`base-rpc.publicnode.com`):

- `eth_getCode` for the account code.
- `eth_getBalance` for the ETH balance.
- `eth_blockNumber` for the current block, which anchors the scan window.

## Step 2: delegation decode

If the account code is exactly the EIP-7702 designator, the 3-byte prefix `0xef0100` followed by a 20-byte address (23 bytes of code in total), the scan records the trailing address as the active delegate in `eip7702Delegate`. Any other code shape is reported as contract code with no delegation. See [EIP-7702 delegation](eip-7702.md).

## Step 3: the scan window

The window is fixed: from the current block back 1,296,000 blocks, which is 30 days at Base's 2-second block time. Log reads move through the window in chunks of 50,000 blocks, so one pass over the window is 26 chunk calls.

## Step 4: discovery, three passes in parallel

KERN does not scan every ERC-20 contract on Base. It works from a fixed registry: 16 widely held Base assets and 9 known spender contracts, listed in [How the scanner works](scanner.md). Three independent passes run concurrently:

1. **Registry log pass.** `eth_getLogs` for ERC-20 `Approval` events with the scanned address as owner, over the registry assets. The free endpoint accepts at most 10 contract addresses per call, so the 16 assets are queried in 2 groups: 2 x 26 = 52 log calls per scan. When several approvals exist for the same token and spender, the one from the latest block wins.
2. **Current-state matrix.** A direct `allowance(owner, spender)` call for every registry pair: 16 assets x 9 spenders = 144 calls at the current block. This pass catches approvals whose events are older than the 30-day window, because it reads present state instead of history.
3. **Permit2 pass.** Two parts: `eth_getLogs` for Permit2's own `Approval` events with the scanned address as owner (26 calls; this covers any asset routed through Permit2, including assets outside the registry), and a direct Permit2 `allowance(owner, token, spender)` read for the registry pairs (16 x 8 = 128 calls; Permit2 itself is skipped as a spender inside Permit2).

RPC calls are batched, and failed calls are retried with backoff. If a log chunk still fails after retries, the scan continues and the response notes say so: `some registry log chunks failed; results may be incomplete`, or the Permit2 equivalent.

## Step 5: verification against current state

Discovery only produces candidates. Every candidate pair is then re-read at the current block:

- A direct ERC-20 candidate is kept only if `allowance()` returns more than zero right now.
- A Permit2 candidate is kept only if its current amount is more than zero and it has not expired. Permit2 allowances carry a 48-bit expiration; an expired one is dropped. An expiration of zero is treated as no expiration set.
- If more than 120 candidate pairs survive discovery, the list is cut at 120 and the response notes record the truncation.

An approval is flagged `unlimited` when its verified current amount reaches 2^255 for a direct ERC-20 approval, or 2^150 of the 160-bit amount field for a Permit2 allowance. Token symbols are read with a `symbol()` call for up to 60 distinct tokens in the result.

## Step 6: the verdict

The verdict is computed from this scan's verified findings only, in this order:

| Level | Rule |
| --- | --- |
| CRITICAL | An EIP-7702 delegation is active and at least one unlimited approval is open. |
| HIGH | At least one unlimited approval is open, or an EIP-7702 delegation is active. |
| MEDIUM | At least one open approval exists, none unlimited, and no delegation is active. |
| LOW | No open approvals and no delegation were found within the scanned coverage. |

The full definitions are in [Verdict levels](verdicts.md).

## Step 7: counters

The backend keeps two families of counters, persisted across restarts. The `*Found` counters count unique findings: one per owner, source, token and spender for approvals, and one per owner and delegate for delegations, so repeat scans of the same finding do not raise them. The `*Events` counters keep the raw per-scan totals. The stats endpoint also returns the last 8 fresh scans (address, verdict level, unlimited count, timestamp). The scan responses themselves are held only in the 120-second memory cache; they are not written to disk.

## What a review does not check

Stated as plainly as the coverage:

- **Approvals outside the registry.** An approval on an unlisted asset, granted to an unlisted spender, with no Permit2 involvement and no event inside the 30-day window, is not covered. The current-state matrix and the Permit2 log pass close part of that gap, not all of it.
- **Offchain permits.** A signed permit that has never been submitted onchain appears in no allowance read. KERN reports onchain state only.
- **The delegate's code.** A delegation finding reports the delegate contract's address. KERN does not audit what that contract's code does.
- **Balances beyond ETH.** A scan returns the ETH balance. Token balances are not part of the review.
- **Transaction history and behavior.** KERN reads permission state, not what the account has done.
- **Other chains.** Base mainnet (chain id 8453) only.
- **Anything offchain about the task.** On the website, the required / extra / missing sort compares the permissions found onchain against the task profile of the case in the page. The API verdict itself is computed from the findings alone.

## Read-only, by construction

The scanner holds no keys, signs nothing and sends no transactions. Every step above is a read. KERN reports the permission state it finds; changing that state (revoking an approval, clearing a delegation) is an onchain action only the account owner can take.
