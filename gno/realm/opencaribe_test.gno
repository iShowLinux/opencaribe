package opencaribe

import (
	"chain"
	"chain/banker"
	"strings"
	"testing"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
)

var (
	modAddr    = testutils.TestAddress("opencaribe-moderator")
	buyerAddr  = testutils.TestAddress("opencaribe-buyer")
	sellerAddr = testutils.TestAddress("opencaribe-seller")
	otherAddr  = testutils.TestAddress("opencaribe-other")
	selfAddr   = chain.PackageAddress("gno.land/r/opencaribe")
)

func resetEscrow() {
	// gno test initializes packages with no origin caller, so simulate
	// deployment as modAddr through the exact helper init() calls on chain.
	testing.SetOriginCaller(modAddr)
	initModeratorFromDeployment()
	orders = avl.NewTree()
	orderCount = 0
	lockedUgnot = 0
}

func balance(who address) int64 {
	return banker.NewReadonlyBanker().GetCoin(who, "ugnot")
}

func sendCoins(amount int64) {
	if amount == 0 {
		testing.SetOriginSend(nil)
		return
	}
	testing.SetOriginSend(chain.Coins{chain.NewCoin("ugnot", amount)})
	testing.IssueCoins(selfAddr, chain.Coins{chain.NewCoin("ugnot", amount)})
}

func createAs(cur realm, t *testing.T, amount int64) uint64 {
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	sendCoins(amount)
	return CreateOrder(cross(cur), sellerAddr, "listing-tt-001", amount)
}

func TestCreateAndReleasePaysSeller(cur realm, t *testing.T) {
	resetEscrow()
	id := createAs(cur, t, 5000000)
	uassert.Equal(t, uint64(1), id)
	uassert.Equal(t, int64(5000000), LockedUgnot())
	uassert.True(t, strings.Contains(OrderInfo(id), StatusFunded))

	sellerBefore := balance(sellerAddr)
	// Seller and third parties cannot release.
	testing.SetRealm(testing.NewUserRealm(sellerAddr))
	uassert.AbortsContains(t, cur, "only the buyer", func() { Release(cross(cur), id) })
	testing.SetRealm(testing.NewUserRealm(otherAddr))
	uassert.AbortsContains(t, cur, "only the buyer", func() { Release(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	Release(cross(cur), id)
	uassert.Equal(t, sellerBefore+5000000, balance(sellerAddr))
	uassert.Equal(t, int64(0), LockedUgnot())
	uassert.True(t, strings.Contains(OrderInfo(id), StatusReleased))

	// No double release.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	uassert.AbortsContains(t, cur, "not funded", func() { Release(cross(cur), id) })
}

func TestSellerCancelRefundsBuyer(cur realm, t *testing.T) {
	resetEscrow()
	id := createAs(cur, t, 2500000)
	buyerBefore := balance(buyerAddr)

	// Buyer cannot unilaterally cancel (that would unwind the escrow).
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	uassert.AbortsContains(t, cur, "only the seller", func() { Cancel(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(sellerAddr))
	Cancel(cross(cur), id)
	uassert.Equal(t, buyerBefore+2500000, balance(buyerAddr))
	uassert.Equal(t, int64(0), LockedUgnot())
	uassert.True(t, strings.Contains(OrderInfo(id), StatusRefunded))
}

func TestDisputeLocksAndModeratorResolvesToBuyer(cur realm, t *testing.T) {
	resetEscrow()
	id := createAs(cur, t, 4000000)
	buyerBefore := balance(buyerAddr)

	testing.SetRealm(testing.NewUserRealm(otherAddr))
	uassert.AbortsContains(t, cur, "only the buyer or seller", func() { Dispute(cross(cur), id) })

	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	Dispute(cross(cur), id)
	uassert.True(t, strings.Contains(OrderInfo(id), StatusDisputed))
	uassert.Equal(t, int64(4000000), LockedUgnot())

	// Locked while disputed.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	uassert.AbortsContains(t, cur, "not funded", func() { Release(cross(cur), id) })
	testing.SetRealm(testing.NewUserRealm(sellerAddr))
	uassert.AbortsContains(t, cur, "not funded", func() { Cancel(cross(cur), id) })

	// Only the moderator resolves.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	uassert.AbortsContains(t, cur, "moderator only", func() { ResolveDispute(cross(cur), id, false) })

	testing.SetRealm(testing.NewUserRealm(modAddr))
	ResolveDispute(cross(cur), id, false)
	uassert.Equal(t, buyerBefore+4000000, balance(buyerAddr))
	uassert.Equal(t, int64(0), LockedUgnot())
	uassert.True(t, strings.Contains(OrderInfo(id), StatusRefunded))
}

func TestDisputeResolvedToSeller(cur realm, t *testing.T) {
	resetEscrow()
	id := createAs(cur, t, 1000000)
	sellerBefore := balance(sellerAddr)

	testing.SetRealm(testing.NewUserRealm(sellerAddr))
	Dispute(cross(cur), id)
	testing.SetRealm(testing.NewUserRealm(modAddr))
	ResolveDispute(cross(cur), id, true)
	uassert.Equal(t, sellerBefore+1000000, balance(sellerAddr))
	uassert.True(t, strings.Contains(OrderInfo(id), StatusReleased))
}

func TestCreateValidation(cur realm, t *testing.T) {
	resetEscrow()

	// Amount sent must match the declared amount.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	sendCoins(100)
	uassert.AbortsContains(t, cur, "expected", func() {
		CreateOrder(cross(cur), sellerAddr, "listing-1", 200)
	})

	// Buyer cannot escrow to themselves.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	sendCoins(100)
	uassert.AbortsContains(t, cur, "must differ", func() {
		CreateOrder(cross(cur), buyerAddr, "listing-1", 100)
	})

	// Listing id charset/length.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	sendCoins(100)
	uassert.AbortsContains(t, cur, "listing id", func() {
		CreateOrder(cross(cur), sellerAddr, "bad|listing", 100)
	})

	// Zero amount.
	testing.SetRealm(testing.NewUserRealm(buyerAddr))
	sendCoins(0)
	uassert.AbortsContains(t, cur, "positive", func() {
		CreateOrder(cross(cur), sellerAddr, "listing-1", 0)
	})

	uassert.Equal(t, uint64(0), OrderCount())
}

func TestModeratorTransferAndRender(cur realm, t *testing.T) {
	resetEscrow()
	uassert.Equal(t, modAddr, Moderator())

	testing.SetRealm(testing.NewUserRealm(otherAddr))
	uassert.AbortsContains(t, cur, "moderator only", func() { TransferModerator(cross(cur), otherAddr) })

	testing.SetRealm(testing.NewUserRealm(modAddr))
	TransferModerator(cross(cur), otherAddr)
	uassert.Equal(t, otherAddr, Moderator())

	id := createAs(cur, t, 3000000)
	home := Render("")
	uassert.True(t, strings.Contains(home, "OpenCaribe Escrow"))
	uassert.True(t, strings.Contains(home, "listing-tt-001"))
	detail := Render("order/1")
	uassert.True(t, strings.Contains(detail, StatusFunded))
	uassert.True(t, strings.Contains(Render("order/99"), "Not Found"))
	uassert.Equal(t, uint64(1), id)
}
