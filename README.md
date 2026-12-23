![KERN](assets/kern-token.jpg)

# KERN

**Agent Quant Forensics.**

KERN reads what an AI agent is allowed to do on Base, and cuts what it does not need.

An agent that trades or operates onchain accumulates permissions over time: ERC-20 approvals, Permit2 allowances, delegated execution. Most of them are never reviewed again. KERN makes that surface visible and enforceable.

- Website: https://kern.ai.id
- X: https://x.com/kernsecurity
- GitHub: https://github.com/kernsecurity/kern

## The scanner, live

![A live scan result on kern.ai.id](assets/kern-live-scan.jpg)

A live scan on kern.ai.id. The result strip reports the account type, its ETH balance, its active approvals and any EIP-7702 delegation, read from Base mainnet at the current block.

![Access review of a live scan](assets/kern-live-review.jpg)

The access review for the same address: an EIP-7702 delegation and an unlimited WETH allowance to Permit2, each checked against the reference task profile. Verdict: CRITICAL.

## What is live

- A public scanner on Base mainnet. Enter a wallet address and get a verdict built from its current onchain state: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, checked against the live allowance values.

- Verdict levels: CRITICAL, HIGH, MEDIUM, LOW, with the findings behind each verdict listed in the response.

- Scan statistics served by the same backend: scans served, unique unlimited approvals found, unique delegations found, current Base block.

## What KERN is

1. Public verdict: a free scan with no wallet connection required.

2. API: the same verdict as a machine-readable call for agents and tools.

3. Live state: every scan reads Base mainnet as it stands now: approval and delegation events over a 30-day window, each allowance verified against the current onchain value. No stored reports.

## Documentation

- [How the scanner works](docs/scanner.md): what a scan reads, the registry-scan method and its coverage limits, stated plainly.
- [API](docs/api.md): endpoints, parameters, response structure and errors, with captured production responses.
- [Verdict levels](docs/verdicts.md): the exact rule behind CRITICAL, HIGH, MEDIUM and LOW, and what each finding means.

## Source

The scanner backend that runs in production is published under [src/](src/): the API server (`scanner.js`), the scan library (`scanlib.js`) and the Keccak-256 implementation it uses (`keccak.js`). It is read-only, holds no keys and writes nothing onchain.

## Record

Changes are logged in [CHANGELOG.md](CHANGELOG.md).

## Status

KERN runs live on Base mainnet. The scanner and the API read current onchain state, and the statistics endpoint reports the scans the backend has actually served.
