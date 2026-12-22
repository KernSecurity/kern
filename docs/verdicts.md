# Verdict levels

Every scan ends in one verdict. The verdict is computed from the findings of that scan only: the open approvals that are still live onchain, how many of them are unlimited, how many came through Permit2, and whether the account delegates execution under EIP-7702.

## Rules

The rules are exact and applied in this order:

| Level | Rule |
| --- | --- |
| CRITICAL | An EIP-7702 delegation is active **and** at least one unlimited approval is open. |
| HIGH | At least one unlimited approval is open, **or** an EIP-7702 delegation is active. |
| MEDIUM | At least one open approval exists, none of them unlimited, and no delegation is active. |
| LOW | No open approvals and no delegation were found within the scanned coverage. |

A LOW verdict is scoped to the scan coverage. It means nothing was found in the registry and the log window the scanner reads, not that an address is provably clean everywhere. The `notes` field of every response states the coverage in plain text. See [How the scanner works](scanner.md).

## The findings

### EIP-7702 delegation

Under EIP-7702 an externally owned account can delegate its execution to a contract. The account keeps its address and balance, but the delegated contract's code runs when the account is called. A delegation is powerful and persistent: it stays in place until the account replaces or clears it, and it is easy to forget after signing it once.

The scanner reads the account's code. A delegated account carries code that points at its delegate; the scan returns that contract address in the `eip7702Delegate` field, or `null` when there is no delegation.

### Unlimited ERC-20 allowance

An ERC-20 approval lets a spender contract move a defined amount of one asset from the owner's account. Approvals are usually granted to routers and settlement contracts so swaps can settle. The risk is the amount and the lifetime: a standard `approve` does not expire, and it stays live until the owner revokes it or spends it down.

The scanner flags an ERC-20 approval as unlimited when the current allowance is at least 2^255, which in practice means the approval was set to the maximum value and the spender can move any balance the account holds or receives later.

### Permit2 allowances

Permit2 is Uniswap's shared allowance contract (`0x000000000022d473030f116ddee9f6b43ac78ba3`). Instead of approving each spender on each asset contract, the owner approves Permit2 once, and Permit2 keeps its own per-spender allowances with amounts and expirations.

Permit2 findings appear in the approval list with `source` set to `permit2` and an `expiresAt` timestamp. A Permit2 allowance is flagged unlimited when its amount is at least 2^150 of its 160-bit amount field. An expired Permit2 allowance is not reported as open.

## The verdict object

The `verdict` field of a scan response summarizes the findings:

| Field | Meaning |
| --- | --- |
| `level` | One of CRITICAL, HIGH, MEDIUM, LOW, per the rules above. |
| `approvals` | Number of open approvals found. |
| `unlimited` | Number of those approvals flagged unlimited. |
| `permit2` | Number of those approvals held through Permit2. |
| `delegation` | `true` when an EIP-7702 delegation is active. |
| `summary` | The same counts as one sentence, for display. |
