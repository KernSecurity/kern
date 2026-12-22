# KERN

**Agent Quant Forensics.**

KERN reads what an AI agent is allowed to do on Base, and cuts what it does not need.

An agent that trades or operates onchain accumulates permissions over time: token approvals, Permit2 allowances, delegated execution. Most of them are never reviewed again. KERN makes that surface visible and enforceable.

## What is live

- A public scanner on Base mainnet. Enter a wallet address and get a verdict built from its current onchain state: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, checked against the live allowance values.
- Verdict levels: CRITICAL, HIGH, MEDIUM, LOW, with the findings behind each verdict listed in the response.
- Scan statistics served by the same backend: scans served, unlimited approvals found, delegations found, current Base block.

## What KERN is

1. Public verdict: a free scan with no wallet connection required.
2. API: the same verdict as a machine readable call for agents and tools.
3. Continuous guard: ongoing monitoring of an agent permission surface, not a one time check.

## Status

KERN is in build. The scanner above is live on Base mainnet. Token: not launched.
