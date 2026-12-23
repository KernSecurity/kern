# Roadmap

Where KERN is, and what is being built next, in order. An item moves to *Live* only when it is running in production and documented in this repository; the [changelog](../CHANGELOG.md) records the day each item lands. Nothing is announced before it runs.

## Live

- **Public scanner.** One address on Base mainnet, one verdict: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, each allowance verified against its current onchain value before it is reported. Free, no wallet connection. ([How the scanner works](scanner.md))
- **Verdict levels.** CRITICAL, HIGH, MEDIUM and LOW, each with the findings behind it listed in the response. ([Verdict levels](verdicts.md))
- **Read-only API.** `GET /api/scan` returns the same verdict as a machine-readable response for agents and tools. No authentication. ([API](api.md))
- **Published method.** The production scan library is in this repository under `src/`, and the [methodology](methodology.md) states what a review checks and what it does not.
- **Token.** $KERN is live on Base with the parameters in [Tokenomics](tokenomics.md).

## Next

- **Continuous watch.** Scheduled re-scans of watched addresses, with change detection between scans: a new approval, a raised allowance or a new delegation raises an alert instead of waiting to be found by hand. This is the watch layer of the token's utility.
- **Wider registry coverage.** The registry-scan works over a fixed registry of assets and spender contracts. The registry grows release by release, and each addition is listed in the changelog with the coverage it adds.
- **Scan history.** Stored verdicts per address, so a report shows how an address's permission surface changed over time instead of only how it stands now.

## Later

- **Agent integrations.** API keys with rate tiers for holders, and an MCP endpoint so an agent can call KERN inside its own task loop and check its permissions against the task before it acts. This is the agent layer of the token's utility.
- **Additional networks.** The same review on other EVM networks, after Base coverage is complete. Base stays the reference implementation.

## Ground rules

- **Read-only, permanently.** Every stage of this roadmap keeps the same boundary: KERN reads chain state and reports it. It holds no keys, signs nothing and writes nothing onchain, and no roadmap item changes that.
- **Documented or not shipped.** A feature is live when its documentation in this repository describes what is actually running. If the docs and the product disagree, the product is wrong until they match.
- **No dates promised in advance.** Work is ordered, not scheduled in public. The changelog is the record of what landed and when.
