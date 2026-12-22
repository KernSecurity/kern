# KERN

**Agent Quant Forensics.**

KERN reads what an AI agent is allowed to do on Base, and cuts what it does not need.

An agent that trades or operates onchain accumulates permissions over time: ERC-20 approvals, Permit2 allowances, delegated execution. Most of them are never reviewed again. KERN makes that surface visible and enforceable.

- Website: https://kern.ai.id
- X: https://x.com/kernsecurity
- GitHub: https://github.com/kernsecurity/kern

## What is live

- A public scanner on Base mainnet. Enter a wallet address and get a verdict built from its current onchain state: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, checked against the live allowance values.

- Verdict levels: CRITICAL, HIGH, MEDIUM, LOW, with the findings behind each verdict listed in the response.

- Scan statistics served by the same backend: scans served, unlimited approvals found, delegations found, current Base block.

## What KERN is

1. Public verdict: a free scan with no wallet connection required.

2. API: the same verdict as a machine readable call for agents and tools.

3. Continuous guard: ongoing monitoring of an agent permission surface, not a one time check.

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
