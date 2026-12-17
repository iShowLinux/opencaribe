# OpenCaribe — Gnome Tavern BUIDL (DoraHacks)

## BUIDL details (submission text)

The Gnome Tavern rules ask for these two lines at the very top of the BUIDL Details, with the realm deployed under
your own address (see Deploy below):

```text
Mainnet deployment link: https://gno.land/r/<your-g1-address>/opencaribe/v1
Mainnet realm or package path: gno.land/r/<your-g1-address>/opencaribe/v1
```

**Project name:** OpenCaribe — GNOT escrow for a Caribbean classifieds marketplace

**Tagline:** Buy and sell across Trinidad and Tobago and Venezuela with GNOT held in on-chain escrow until the buyer confirms receipt.

**Description:**

OpenCaribe (https://opencaribe.vercel.app) is a live, country-aware classifieds
marketplace for Trinidad and Tobago and Venezuela, built to run well on modest
devices and slow connections: browsing, search, country pages, a bilingual UI,
a validated listing wizard, wallet/account posting, buyer/seller messaging and
a Caribbean news player are implemented and verified end-to-end.

Crypto settlement is rolled out in explicit phases (ADR 0007,
`docs/decisions/0007-gnot-settlement-phases.md`): P1 read-only Adena wallet
connect on the Onyx testnet is done, and testnet checkout already broadcasts
real GNOT payments. For Gnome Tavern we built **P3: the escrow realm** — the
missing piece that makes GNOT checkout safe between strangers.

The realm (`gno/realm/opencaribe.gno`, ~10 KB of Gno, no fees) implements the
full order lifecycle on gno.land:

- `CreateOrder(seller, listingID, amountUgnot)` — the buyer deposits GNOT for a
  listing; the declared amount must equal the ugnot actually sent, so a UI or
  wallet mismatch can never escrow a different amount than shown.
- `Release(orderID)` — the buyer releases the deposit to the seller on receipt.
- `Cancel(orderID)` — the seller cancels a funded order, refunding the buyer.
  A buyer cannot unilaterally unwind escrow after funding.
- `Dispute(orderID)` — either party flags a dispute; funds lock (release and
  cancel no longer apply) until resolution.
- `ResolveDispute(orderID, releaseToSeller)` — the moderator (bound to the
  deployer in `init()`, transferable) settles a disputed order to the seller
  or refunds the buyer.
- `Render()` — gnoweb pages listing recent orders and per-order detail, plus
  `OrderInfo` / `OrderCount` / `LockedUgnot` queries and an event per
  transition (`OrderCreated`, `OrderReleased`, `OrderRefunded`,
  `OrderDisputed`, `DisputeResolved`).

Orders are stored in an AVL tree keyed by sequence id (flat gas as history
grows), payouts use checks-effects-interactions ordering, and the realm's
escrow liability (`LockedUgnot`) is tracked explicitly. Six `gno test` cases
cover create/release, seller-cancel refund, dispute locking, moderator
resolution both ways, authorization failures, amount-mismatch validation and
Render output — all passing, `gno lint` clean.

**Realm path:** `gno.land/r/<your-g1-address>/opencaribe/v1`

**Links:** Live app https://opencaribe.vercel.app · Repository
https://github.com/iShowLinux/opencaribe · ADR 0007
`docs/decisions/0007-gnot-settlement-phases.md`

**Roadmap:** wire the realm into checkout as opt-in escrow per category
(direct transfer stays the default), independent audit before any mainnet
value (ADR 0007 requires it), then P4 mainnet with conversion quotes and
compliance review for high-value categories.

## Realm API

| Function | Caller | Effect |
| --- | --- | --- |
| `CreateOrder(cur, seller, listingID, amountUgnot) uint64` | buyer (GNOT attached) | Escrows the deposit, returns order id |
| `Release(cur, id)` | buyer | Pays seller |
| `Cancel(cur, id)` | seller | Refunds buyer |
| `Dispute(cur, id)` | buyer or seller | Locks funds pending resolution |
| `ResolveDispute(cur, id, releaseToSeller)` | moderator | Pays seller or refunds buyer |
| `TransferModerator(cur, next)` | moderator | Hands over dispute resolution |
| `OrderInfo(id)`, `OrderCount()`, `LockedUgnot()`, `Moderator()` | anyone | Queries |
| `Render(path)` | gnoweb | `/` recent orders, `/order/<id>` detail |

Listing ids are 1–64 chars of `[A-Za-z0-9._:-]` (the app's listing slug/id).
Amounts are integer `ugnot` (1 GNOT = 1,000,000 ugnot).

## Run the tests

With a Gno v1.9.0 checkout (`GNOROOT` pointing at it; gno.land mainnet runs v1.9.0 since 2026-12-15), stage the realm into
the examples workspace so `gno.land/p/nt/avl/v0` resolves, then:

```bash
mkdir -p "$GNOROOT/examples/gno.land/r/opencaribe"
cp gno/realm/*.gno gno/realm/gnomod.toml "$GNOROOT/examples/gno.land/r/opencaribe/"
cd "$GNOROOT/examples/gno.land/r/opencaribe"
gno lint . && gno test -v .
```

## Deploy

A package is immutable at its path; deploy under the deployer's namespace
with a version suffix, rewriting the module line in a staging copy (the
checked-in `gnomod.toml` keeps the generic `gno.land/r/opencaribe` path):

```bash
DEPLOYER=<your-g1-address>   # the address of the key that signs below
PKG="gno.land/r/${DEPLOYER}/opencaribe/v1"
STAGE="$(mktemp -d)"
cp gno/realm/opencaribe.gno gno/realm/gnomod.toml "$STAGE/"
sed -i "s|gno.land/r/opencaribe|${PKG}|" "$STAGE/gnomod.toml"

# Onyx testnet first. Add `-simulate only` to price it without broadcasting.
# The realm stores about 22,916 bytes; the chain charges 100 ugnot per byte (about 2.3 GNOT),
# so the deposit cap must be at least that or GPAS parks the package.
gnokey maketx addpkg \
  --pkgpath "$PKG" --pkgdir "$STAGE" \
  --max-deposit 3000000ugnot \
  --remote https://rpc.onyx.testnets.gno.land:443 --chainid onyx-1 \
  --gas-fee 20000ugnot --gas-wanted 20000000 \
  --broadcast <your-key-name>

# Mainnet: the same with the mainnet RPC and chain id.
gnokey maketx addpkg \
  --pkgpath "$PKG" --pkgdir "$STAGE" \
  --max-deposit 3000000ugnot \
  --remote https://rpc.gno.land:443 --chainid gnoland-1 \
  --gas-fee 20000ugnot --gas-wanted 20000000 \
  --broadcast <your-key-name>
```

Verify the realm renders: https://onyx.testnets.gno.land/r/<your-g1-address>/opencaribe/v1 (testnet) and
https://gno.land/r/<your-g1-address>/opencaribe/v1 (mainnet). gno.land reviews every new package (GPAS,
https://gpas.gno.land) before enabling it; check its verdict there.

The `--max-deposit` value is a ceiling; the chain charges the actual storage
cost of the package. Deploying the realm holds no value by itself; per ADR 0007,
real-value use waits for the independent audit.

### Try it (testnet, after deploy)

```bash
# Buyer escrows 5 GNOT for a listing (seller address + listing id as args):
gnokey maketx call --pkgpath "$PKG" --func CreateOrder \
  --args <seller-g1-address> --args listing-tt-001 --args 5000000 \
  --send 5000000ugnot \
  --remote https://rpc.onyx.testnets.gno.land:443 --chainid onyx-1 \
  --gas-fee 1000000ugnot --gas-wanted 10000000 --broadcast <buyer-key>

# Buyer releases order 1 to the seller:
gnokey maketx call --pkgpath "$PKG" --func Release --args 1 \
  --remote https://rpc.onyx.testnets.gno.land:443 --chainid onyx-1 \
  --gas-fee 1000000ugnot --gas-wanted 10000000 --broadcast <buyer-key>
```

## Status / honesty notes

- The realm and tests in this PR are complete and green locally.
- Deployment is an operator step (signing key + storage deposit), done under
  the project's own address. Nothing in this document claims a live realm
  until the deploy transaction is linked from the BUIDL page.
- The realm passes `gno lint` and all six tests on gno v1.9.0.
- The moderator is a single account in v1 — appropriate for opt-in escrow
  categories at launch, and transferable to a multisig/DAO realm later
  without changing the order lifecycle.
