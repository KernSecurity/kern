# Tokenomics

$KERN is the token of the KERN scanner on Base. This page states the launch parameters exactly as they are set in the launch contract, and what holding the token is for. The full statement of the problem, the method and the token is the [whitepaper](whitepaper.md).

## Supply

| | |
| --- | --- |
| Total supply | 1,000,000,000 KERN |
| Decimals | 18 |
| Minting | Minted once at launch. The supply is fixed; there is no mint function and no further issuance. |
| Presale | None |
| Team allocation | None. There is no reserved tranche for the team, advisors or marketing. |
| Creator buy at launch | 0 |

## Market

| | |
| --- | --- |
| Chain | Base mainnet (chain id 8453) |
| Pair | KERN / ETH |
| Venue | Uniswap v4, deployed through Clanker |
| Liquidity | Locked by the launch contract |
| Starting market cap | 2.57 ETH |

## Tax

A 3% tax applies to buys and to sells.

| Share | Destination |
| --- | --- |
| 2.5% | The project, funding scanner operations: RPC access, compute and development |
| 0.5% | Clanker, the launch platform |

The split is set in the launch configuration and collected by the market contracts. 100% of the project share goes to the project wallet.

## Utility

The public scanner is free and stays free: one scan, one verdict, no wallet and no holding required. Holding $KERN is what the continuous and machine layers are built on, in the order set by the [roadmap](roadmap.md):

1. **Watch layer.** Holding KERN activates continuous watching: addresses under watch are re-scanned on a schedule, and the holder is alerted when a watched address's permission surface changes: a new approval, a changed allowance, a new delegation.
2. **Agent layer.** Holding KERN unlocks the machine tier: API keys with higher rate limits for the scan API, and access to the MCP endpoint that lets an agent check its own permissions inside its task loop.

Each layer opens when it is built, tested and documented in this repository. Until a layer is live, holding confers no claim on it beyond this published plan, and this page is updated the day a layer opens.

## What the token is not

- Holding KERN is not required to use the public scanner.
- KERN makes no promise of return. The tax funds operations; it is not distributed as yield.
- The scanner is read-only with or without the token: it holds no keys, signs nothing and writes nothing onchain.
