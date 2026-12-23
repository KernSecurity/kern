# Changelog

## 2026-12-23

- $KERN token launched on Base via Clanker. Contract: `0x8F92d3054CA72D450a1657f443AEDcEa845FcccC`. Tax is 3% on buys and sells: 2.5% to the project, 0.5% to Clanker.
- Launch announced on X (@KernSecurity): a launch post and a scan workflow video post, each closing with the contract address. The X bio and the GitHub profile bio carry the contract, and the landing page at kern.ai.id carries it in the top bar.
- Token section added to the README with the contract address and the tax split.
- README updated after the launch: the Status section records the launch date and the contract, a scan in progress capture was added to "Run it", and the token image was added to the Token section.
- New docs: Tokenomics (supply, market, the 3% tax split and the token's utility layers) and Roadmap (live, next and later, with the ground rules each stage ships under). Both are linked from the README documentation list.
- GitHub profile picture set to the KERN token image.

- README corrected: the "Continuous guard" item in "What KERN is" is replaced by "Live state", the on-demand model the scanner actually runs. The same correction was applied to the X bio.
- Scan statistics now count unique findings (one per owner and finding); per-scan totals are kept separately as event counters.
- Scan path rebuilt: the registry log pass queries tokens in groups of up to 10 contract addresses per call (52 log calls per scan instead of 416), the three discovery passes run concurrently, and the dead full-log-scan attempt against mainnet.base.org is removed. A fresh scan of the published CRITICAL case now completes in about 4 to 10 seconds through the public API.
- Social preview added to the website: meta description, Open Graph and Twitter card tags.
- LICENSE file added (MIT).
- README gained a visual section with the token art and live scan captures.
- README corrected again on audit: the intro no longer says KERN "cuts" access or makes it "enforceable". KERN is read-only; the text now says it reads live permission state and reports it, and that changing onchain state is up to the account owner.
- GitHub pack expanded: fresh captures from the live site (front page, scan result strip, lab instrument, access review, decision log, case report, and a start-to-verdict scan GIF), the two review diagrams as PNG, a "How a review works" section and a verdict summary table in the README.
- New docs: Methodology (a review computed step by step from the production code, with what a review does not check), EIP-7702 delegation (detection and limits), and an FAQ limited to what the product does.
- Examples: the CRITICAL case and a LOW case, captured byte-faithful from the production API, added next to the existing scan response.

## 2026-12-22

- Project website online at kern.ai.id, with the live scan served from the production backend.
- GitHub repository published under the project account, with documentation and the scanner source.
- X profile online at x.com/kernsecurity.

## 2026-12-21

- Scanner v1 live on Base mainnet: wallet scans with verdict levels (CRITICAL, HIGH, MEDIUM, LOW) and a public stats endpoint with real counters.
- Scan coverage at v1: EIP-7702 delegation, ERC-20 approvals and Permit2 allowances, read with the registry-scan method over a 30 day window.
