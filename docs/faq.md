# FAQ

Short answers, limited to what the product actually does. The detail behind each answer is in [Methodology](methodology.md) and [How the scanner works](scanner.md).

## What does KERN check?

One address on Base mainnet: whether it delegates execution under EIP-7702, which ERC-20 approvals it currently grants, and which allowances it holds inside Permit2. Every approval is verified against its current onchain allowance before it is reported. The result is a verdict: CRITICAL, HIGH, MEDIUM or LOW, per the rules in [Verdict levels](verdicts.md).

## What does a LOW verdict mean?

That the scan found no open approvals and no delegation inside its coverage: a registry of 16 widely held Base assets and 9 known spender contracts, plus Permit2 activity, over a 30-day event window. It does not mean the address is provably clean everywhere. Every response carries a `notes` field that states the coverage of that specific scan.

## Why did a scan miss an approval I know exists?

Coverage, most likely. An approval is outside the scan when its asset and its spender are both outside the registry, it does not run through Permit2, and its event is older than the 30-day window. The method and its boundaries are described in [Methodology](methodology.md), and the `notes` field of the response says which parts of a given scan completed.

## Do I need to connect a wallet or hand over a key?

No. A scan needs only the address, typed into the page at kern.ai.id or passed to the API. The scanner holds no keys, signs nothing and sends no transactions. It only reads.

## Can KERN remove an approval or clear a delegation for me?

No. KERN is read-only: it reports the permission state it finds onchain. Revoking an approval or clearing an EIP-7702 delegation is an onchain transaction that only the account owner can sign.

## What data does a scan read?

Public onchain state on Base, through public RPC endpoints: account code, ETH balance, `Approval` event logs, and current `allowance()` values. Nothing offchain, nothing from the address owner, no account or sign-up.

## Does KERN store my scans?

Scan responses are computed from live chain state and cached in memory for 120 seconds per address; they are not written to disk. The backend does keep its own service counters: how many scans it has served, unique findings counted once each, and the last 8 fresh scans (address, verdict level, unlimited count, timestamp), which the public stats endpoint returns.

## Which chains are supported?

Base mainnet only, chain id 8453.

## What does it cost?

The scan on the website and the API are free, with no account and no authentication. Endpoints and response formats are in [API](api.md).
