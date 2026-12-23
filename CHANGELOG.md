# Changelog

## 2026-12-23

- README corrected: the "Continuous guard" item in "What KERN is" is replaced by "Live state", the on-demand model the scanner actually runs. The same correction was applied to the X bio.
- Scan statistics now count unique findings (one per owner and finding); per-scan totals are kept separately as event counters.
- Scan path rebuilt: the registry log pass queries tokens in groups of up to 10 contract addresses per call (52 log calls per scan instead of 416), the three discovery passes run concurrently, and the dead full-log-scan attempt against mainnet.base.org is removed. A fresh scan of the published CRITICAL case now completes in about 4 to 10 seconds through the public API.
- Social preview added to the website: meta description, Open Graph and Twitter card tags.
- LICENSE file added (MIT).
- README gained a visual section with the token art and live scan captures.

## 2026-12-22

- Project website online at kern.ai.id, with the live scan served from the production backend.
- GitHub repository published under the project account, with documentation and the scanner source.
- X profile online at x.com/kernsecurity.

## 2026-12-21

- Scanner v1 live on Base mainnet: wallet scans with verdict levels (CRITICAL, HIGH, MEDIUM, LOW) and a public stats endpoint with real counters.
- Scan coverage at v1: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, read with the registry-scan method over a 30 day window.
