# KERN Whitepaper

**Agent Quant Forensics.**

KERN is a scanner for AI agent permissions on Base. It reads what an address is allowed to do onchain, and reports it against the task the agent was given. This paper states the problem KERN addresses, what it checks, how a review is computed, where its coverage ends, and what the $KERN token is for. Every mechanism described here is the one running in production; the production scan library is published in this repository under [`src/`](../src/), and the step-by-step computation is in [Methodology](methodology.md).

## 1. The problem

An agent that trades or operates onchain accumulates permissions over time. To do its work it grants ERC-20 approvals to routers and settlement contracts, sets allowances inside Permit2, and may delegate its execution to a contract under EIP-7702. Each grant is reasonable at the moment it is signed. The surface they form together is rarely reasonable for long:

- A standard ERC-20 approval does not expire. It stays live until the owner revokes it or spends it down, and an approval set to the maximum lets the spender move any balance the account holds or receives later.
- Permit2 allowances persist inside a shared contract, per spender, and are easy to lose track of once the swap that needed them has settled.
- An EIP-7702 delegation is powerful and persistent: the account keeps its address and balance, but the delegated contract's code runs when the account is called, and the delegation stays in place until it is replaced or cleared.

Tasks change faster than permissions do. An agent reassigned from trading to reading balances keeps the trading approvals. The result is excess access: permissions an address holds that its current task never asked for. Excess access is where agent wallets lose money, because any of it can be exercised by the spender it was granted to, or by whatever compromises that spender, long after the task that justified it ended.

## 2. The intention

KERN makes excess access visible before it costs money. It does one thing: it reads the live permission surface of an address on Base and reports it, checked against the task. It does not cut, block or change any permission. Changing onchain state is up to the account owner; KERN's role is to make sure the owner, or the agent itself, can see the surface clearly enough to act.

The design follows from that intention:

- **Public verdict.** Anyone can scan any address, free, with no wallet connection and no account. The finding is not gated.
- **Live state, not stored reports.** Every scan reads Base mainnet as it stands at request time, and every reported allowance is verified against its current onchain value before it is returned.
- **Coverage stated with the result.** Every response names the method that produced it and the range it read, so a verdict can be judged against its own coverage.

## 3. What KERN checks

A scan of one address on Base mainnet (chain id 8453) reads three kinds of permission:

1. **ERC-20 approvals.** `Approval` events and current `allowance()` values for the address as owner. An approval is flagged unlimited when its current allowance is at least 2^255, which in practice means it was set to the maximum value.
2. **Permit2 allowances.** Allowances held inside Uniswap's Permit2 contract (`0x000000000022d473030f116ddee9f6b43ac78ba3`), reported with their amount and expiration. A Permit2 allowance is flagged unlimited when its amount is at least 2^150 of its 160-bit field. An expired Permit2 allowance is not reported as open.
3. **EIP-7702 delegation.** The account's code is read directly. A delegated account carries code that points at its delegate; the scan returns that contract address, or `null` when there is no delegation.

The scan also returns the account's ETH balance and the current Base block, which anchors the scan window.

## 4. How a review works

A review has three layers:

- **The task** the agent was given.
- **The tools** installed for it.
- **The permissions** the address actually holds onchain.

KERN lines the permissions up against the task and sorts them into three states: **required** (the task asks for it and the address holds it), **extra** (the address holds it and the task never asked for it), and **missing** (the task asks for it and the address does not hold it). Extra is the finding: access beyond the scope of the task.

Underneath the review, the scanner backend produces the findings in three concurrent passes, using one method, reported in every response as `registry-scan`:

- **Log pass.** ERC-20 `Approval` logs for the owner over a fixed registry of 16 widely held Base assets, over the last 30 days (1,296,000 blocks at 2-second block times, read in chunks of 50,000 blocks).
- **Current-state matrix.** A direct `allowance()` check for every registry asset against every known spender: 16 assets x 9 spenders, read at the current block. This catches approvals whose events fall outside the log window.
- **Permit2 pass.** `Approval` logs against the Permit2 contract itself, which cover any asset routed through Permit2, plus a direct Permit2 allowance check for the registry pairs, including each allowance's expiration.

Discovery only produces candidates. Every candidate is then re-read at the current block and kept only if the allowance is still above zero (and, for Permit2, unexpired). The approval list is capped at 120 entries; when the cap is hit, the response notes the truncation. Results are cached per address for 120 seconds.

## 5. Verdict rules

Every scan ends in one verdict, computed from the verified findings of that scan only, in this order:

| Level | Rule |
| --- | --- |
| CRITICAL | An EIP-7702 delegation is active and at least one unlimited approval is open. |
| HIGH | At least one unlimited approval is open, or an EIP-7702 delegation is active. |
| MEDIUM | At least one open approval exists, none of them unlimited, and no delegation is active. |
| LOW | No open approvals and no delegation were found within the scanned coverage. |

The response's verdict object reports the level with the counts behind it: open approvals, unlimited approvals, approvals held through Permit2, whether a delegation is active, and a one-sentence summary. Full definitions are in [Verdict levels](verdicts.md).

## 6. Coverage and limits, stated plainly

Registry-scan is a bounded method, and the response says so. Every scan returns a `notes` array that names the RPC that served the reads and describes the coverage of that specific scan, including any log chunks that failed.

- The registry is fixed: 16 assets and 9 known spender contracts, listed in [How the scanner works](scanner.md). Approvals on assets outside the registry, granted to spenders outside the registry, with no Permit2 involvement and with events older than the 30-day window, are not covered. The current-state matrix covers registry pairs regardless of event age; it does not extend coverage beyond the registry.
- A LOW verdict is scoped to this coverage. It means nothing was found in the registry and the log window the scanner reads, not that an address is provably clean everywhere.
- KERN is read-only, permanently. It holds no keys, signs nothing and writes nothing onchain. It reports permissions; it does not revoke, block or enforce anything. Acting on a finding is the account owner's decision and transaction.
- Verdicts describe onchain state at the current block. They are informational and are not financial advice.

## 7. The token

$KERN is the token of the KERN scanner, launched on Base via Clanker on December 23, 2026.

| | |
| --- | --- |
| Contract | `0x8F92d3054CA72D450a1657f443AEDcEa845FcccC` |
| Chain | Base mainnet (chain id 8453) |
| Total supply | 1,000,000,000 KERN |
| Minting | Minted once at launch. The supply is fixed; there is no mint function and no further issuance. |
| Presale | None |
| Team allocation | None |
| Pair | KERN / ETH |
| Venue | Uniswap v4, deployed through Clanker |
| Liquidity | Locked by the launch contract |
| Starting market cap | 2.57 ETH |

A 3% tax applies to buys and to sells: 2.5% to the project, funding scanner operations (RPC access, compute and development), and 0.5% to Clanker, the launch platform. The split is set in the launch configuration and collected by the market contracts; 100% of the project share goes to the project wallet. Holding KERN is not required to use the public scanner, and KERN makes no promise of return: the tax funds operations and is not distributed as yield. Full parameters are in [Tokenomics](tokenomics.md).

## 8. Utility layers: what is live, what is next

Holding $KERN is what the continuous and machine layers are built on. The layers are labelled here exactly as they stand:

**Live now**

- **Public scanner.** One address on Base mainnet, one verdict, free, with no wallet connection and no holding required.
- **Read-only API.** `GET /api/scan` returns the same verdict as a machine-readable response for agents and tools, with no authentication. `GET /api/stats` returns the backend's own counters. ([API](api.md))

**Next, not live**

- **Watch layer.** Holding KERN activates continuous watching: addresses under watch are re-scanned on a schedule, and the holder is alerted when a watched address's permission surface changes: a new approval, a changed allowance, a new delegation.
- **Agent layer.** Holding KERN unlocks the machine tier: API keys with higher rate limits for the scan API, and access to the MCP endpoint that lets an agent check its own permissions inside its task loop.

Each layer opens when it is built, tested and documented in this repository. Until a layer is live, holding confers no claim on it beyond this published plan, and the documentation is updated the day a layer opens.

## 9. Roadmap order

Work is ordered, not scheduled in public; no dates are promised in advance. The [changelog](../CHANGELOG.md) is the record of what landed and when.

1. **Live:** public scanner, verdict levels, read-only API, published method, token.
2. **Next:** continuous watch (the watch layer), wider registry coverage, scan history.
3. **Later:** agent integrations (the agent layer: API keys with rate tiers, MCP endpoint), additional EVM networks after Base coverage is complete.

Two ground rules hold at every stage. Read-only, permanently: no stage changes the boundary in section 6. Documented or not shipped: a feature is live when its documentation in this repository describes what is actually running.

## Documents

- [How the scanner works](scanner.md): what a scan reads, the registry-scan method and its coverage limits.
- [Methodology](methodology.md): how one review is computed, step by step through the production code.
- [EIP-7702 delegation](eip-7702.md): what delegation is, how KERN detects it, and why it matters for agent wallets.
- [Verdict levels](verdicts.md): the exact rule behind each verdict.
- [API](api.md): endpoints, parameters, response structure and errors.
- [Tokenomics](tokenomics.md): the launch parameters and what holding $KERN is for.
- [Roadmap](roadmap.md): what is live, what is next and what comes later.
