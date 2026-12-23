![KERN](assets/kern-token.jpg)

# KERN

**Agent Quant Forensics.**

KERN reads what an AI agent is allowed to do on Base, and reports it against the task the agent was given.

An agent that trades or operates onchain accumulates permissions over time: ERC-20 approvals, Permit2 allowances, delegated execution. Most of them are never reviewed again. KERN makes that surface visible. It reads the live onchain state and reports what it finds. KERN is read-only: it does not cut, block or change any permission. Changing onchain state is up to the account owner.

- Website: https://kern.ai.id
- X: https://x.com/kernsecurity
- GitHub: https://github.com/kernsecurity/kern

## Run it

Go to [kern.ai.id](https://kern.ai.id), paste an address on Base, and press Inspect. No wallet connection, no account, no cost. The same verdict is available as an API call:

```
GET https://kern.ai.id/api/scan?address=0xb4be85887d68a3dfdd5e9826a5b7744379fd34e4
```

![A scan in progress on kern.ai.id, with the backend reading approvals and delegations from Base mainnet](assets/kern-scan-progress.jpg)

A scan in progress: the address is entered, and the backend reads its approvals and delegations from Base mainnet before the verdict is returned.

![A live scan on kern.ai.id, from address entry to the CRITICAL verdict](assets/kern-scan-demo.gif)

A live scan, start to verdict, of the case documented below.

![The scan bar and result strip on kern.ai.id after the scan](assets/kern-scan-result.jpg)

The result strip for that scan: a contract account holding 0.003143 ETH, 1 active approval, an active EIP-7702 delegation, and the verdict line: RISK CRITICAL.

## The scanner, live

![The front page of kern.ai.id: scan field, live counters and the current Base block](assets/kern-hero.jpg)

The front page carries the backend's own counters (scans served, unique unlimited allowances found, unique EIP-7702 delegations found) and the current Base block, served by the production API.

![A live scan result on kern.ai.id](assets/kern-live-scan.jpg)

A live scan on kern.ai.id. The result strip reports the account type, its ETH balance, its active approvals and any EIP-7702 delegation, read from Base mainnet at the current block.

![The inspection instrument in the lab section, opened on the worked case](assets/kern-instrument.jpg)

The lab instrument, opened on the worked case: three layers (task, tools, permissions), 2 requested, 3 differences.

## How a review works

A review has three layers: the task the agent was given, the tools installed for it, and the permissions the address actually holds onchain. KERN lines the permissions up against the task and sorts them into three states: required, extra, missing. Extra is the finding: access the address holds that the task never asked for.

![Diagram of the three layers of a review, sorted into required, extra and missing](assets/kern-diagram-layers.png)

The scanner backend produces the findings: the delegation, the open approvals and the Permit2 allowances, each verified against the current onchain value, plus the verdict. The website presents those findings as the review above. The decision log then follows each permission from the original request to its current state.

![The decision log for the CRITICAL case: requested, extra and missing counts with the permission traces](assets/kern-decision-log.jpg)

The decision log for the case below: 2 requested, 2 extra, 1 missing.

![The case report generated from the review, listing both findings with original and current states](assets/kern-report.jpg)

The report the page generates from a review: each finding with its original and current state, ready to print or save as JSON.

## A real case

One of the first addresses KERN read on Base mainnet came back CRITICAL: `0xb4be85887d68a3dfdd5e9826a5b7744379fd34e4`. Its task profile needed one thing: read balances. What the address actually held:

- Delegated execution under EIP-7702, to `0x63c0c19a282a1b52b07dd5a65b58948a07dae32b`
- An unlimited WETH allowance to Permit2, `0x000000000022d473030f116ddee9f6b43ac78ba3`

![Diagram of the gap: the task asked to read balances; the address holds delegated execution and an unlimited allowance](assets/kern-diagram-gap.png)

![Access review of a live scan](assets/kern-live-review.jpg)

The access review for the same address: an EIP-7702 delegation and an unlimited WETH allowance to Permit2, each checked against the reference task profile. Verdict: CRITICAL.

![The access review dial for the CRITICAL case, with both findings marked Extra](assets/kern-access-review.jpg)

The full captured API responses are kept as files: the [CRITICAL case](examples/scan-critical.json) and a [LOW case](examples/scan-clean.json), an address where the scan found no open approvals and no delegation within its coverage.

## Verdict levels

The verdict is computed from the findings of the scan itself. The exact rules:

| Level | Rule |
| --- | --- |
| CRITICAL | An EIP-7702 delegation is active and at least one unlimited approval is open. |
| HIGH | At least one unlimited approval is open, or an EIP-7702 delegation is active. |
| MEDIUM | At least one open approval exists, none of them unlimited, and no delegation is active. |
| LOW | No open approvals and no delegation were found within the scanned coverage. |

A LOW verdict is scoped to the scan coverage; the response states that coverage in its `notes` field. Full definitions: [Verdict levels](docs/verdicts.md).

## What is live

- A public scanner on Base mainnet. Enter a wallet address and get a verdict built from its current onchain state: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, checked against the live allowance values.

- Verdict levels: CRITICAL, HIGH, MEDIUM, LOW, with the findings behind each verdict listed in the response.

- Scan statistics served by the same backend: scans served, unique unlimited approvals found, unique delegations found, current Base block.

## What KERN is

1. Public verdict: a free scan with no wallet connection required.

2. API: the same verdict as a machine-readable call for agents and tools.

3. Live state: every scan reads Base mainnet as it stands now: approval events over a 30-day window and the delegation read from the account code, each allowance verified against the current onchain value. No stored reports.

## Documentation

- [Whitepaper](docs/whitepaper.md): the full statement: the problem, what KERN checks, how a review works, the verdict rules, the coverage limits, the token and the utility layers.
- [How the scanner works](docs/scanner.md): what a scan reads, the registry-scan method and its coverage limits, stated plainly.
- [Methodology](docs/methodology.md): how one review is computed, step by step through the production code, including what a review does not check.
- [EIP-7702 delegation](docs/eip-7702.md): what delegation is, how KERN detects it, and why it matters for agent wallets.
- [API](docs/api.md): endpoints, parameters, response structure and errors, with captured production responses.
- [Verdict levels](docs/verdicts.md): the exact rule behind CRITICAL, HIGH, MEDIUM and LOW, and what each finding means.
- [FAQ](docs/faq.md): short answers, limited to what the product actually does.
- [Tokenomics](docs/tokenomics.md): the launch parameters as set in the launch contract, and what holding $KERN is for.
- [Roadmap](docs/roadmap.md): what is live, what is next and what comes later, in order.

## Source

The scanner backend that runs in production is published under [src/](src/): the API server (`scanner.js`), the scan library (`scanlib.js`) and the Keccak-256 implementation it uses (`keccak.js`). It is read-only, holds no keys and writes nothing onchain.

## Record

Changes are logged in [CHANGELOG.md](CHANGELOG.md).

## Token

$KERN is live on Base via Clanker. Contract: `0x8F92d3054CA72D450a1657f443AEDcEa845FcccC`

Tax is 3% on buys and sells: 2.5% to the project, 0.5% to Clanker. The project share funds the scanning infrastructure behind the scanner and its API.

![The $KERN token image](assets/kern-token.jpg)

The $KERN token image, also used as the project profile picture.

## Status

$KERN launched on Base via Clanker on December 23, 2026. Contract: `0x8F92d3054CA72D450a1657f443AEDcEa845FcccC`

KERN runs live on Base mainnet. The scanner and the API read current onchain state, and the statistics endpoint reports the scans the backend has actually served.
