# HJN GAME SHOP — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Zero Self-Minting Wallet**: Customers can ONLY create `/users/{userId}` with `walletBalance == 0` and `points == 0`. Only an Admin (`isAdmin()`) can increment `walletBalance` during top-up approval.
2. **Atomic Purchase Deduction**: Customers can only decrement `walletBalance` via a single `writeBatch()` that atomically creates `/orders/{orderId}` (`getAfter` verified) where `order.priceMmk == existing.walletBalance - incoming.walletBalance` and `incoming.walletBalance >= 0`.
3. **Zero Top-Up Self-Approval**: Customers can ONLY create `/topups/{txId}` with `status == 'Pending'`. Only an Admin can transition `'Pending'` -> `'Completed'` or `'Rejected'`. Terminal states (`Completed`, `Rejected`) are locked against further updates.
4. **PII Isolation**: User email and phone/Telegram handle reside strictly in `/users/{userId}/private/info` readable only by `isOwner(userId)` or `isAdmin()`.
5. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable thereafter; `updatedAt` must equal `request.time`.
7. **Personal Password Reset Code Integrity**: `/users/{userId}/private/info` may hold an immutable `passwordResetCode` (`6–32` chars) readable strictly by `isOwner(userId)` or `isAdmin()`, never writable once set, and validated server-side via scrypt hash.
8. **Catalog Override Bounds**: `/catalogOverrides/{gameId}` allows up to `150` packages per game plus optional `mmkSlug`, `autoSyncMmk`, and `category` writable only by `isAdmin()`.
9. **Promo Code Atomicity**: `/promo_codes/{code}` is writable only by `isAdmin()`, listable only by `isAdmin()`, readable (`get`) by verified users only when `active == true`, and `usedCount` can only increment by `+1` atomically alongside a matching `/orders/{lastOrderId}` with `promoCode == code`.
10. **Loyalty Points Redemption Parity**: Customers can only convert `points` into `walletBalance` via an atomic `runTransaction` pairing `/users/{uid}` with `/pointRedemptions/{lastRedeemId}` where `pointsSpent >= 100`, `pointsSpent % 100 == 0`, and `walletAddedMmk == (pointsSpent / 100) * 500`.
11. **Daily Check-In Server-Time Integrity**: Customers can only claim once per Myanmar calendar day (`mmtDayKey(request.time)`) via an atomic transaction pairing `/users/{uid}` (`points`, `checkInStreak`, `lastCheckInDayKey`, `lastCheckInId`) with `/users/{uid}/checkins/{dayKey}` where `pointsAwarded` strictly equals the day's ladder reward (`10..100`) and `claimedAt == request.time`.
12. **Flash Sale Stock Atomicity**: `/flash_sales/{saleId}` is writable by `isAdmin()`, and verified users may only increment `claimedCount` by `order.quantity` within `totalStock` inside an atomic order transaction paired with `/orders/{lastOrderId}` referencing `flashSaleId`.
13. **Duplicate Top-Up Reference Lock**: `/topup_refs/{refKey}` locks each normalized `(method, referenceCode)` while `Active` paired atomically (`getAfter`) with `/topups/{txId}`. Only Admins may release/delete locks upon rejection or cancellation.
14. **Two-Way Support Ticket Replies**: Only Admins may transition `/tickets/{ticketId}` to `'Replied'` or `'Resolved'` and populate `adminReply`, `repliedAt`, and `repliedByEmail`.

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User token has `email: "evankumreng1965@gmail.com"` with `email_verified: false` reading `/topups`.
2. **Self-Mint Balance on Signup**: User creates `/users/{uid}` with `walletBalance: 500000` instead of `0`.
3. **Direct Balance Inflation Update**: User updates `/users/{uid}` setting `walletBalance: 999999` without a matching atomic `/orders` write.
4. **Self-Approve Top-Up on Create**: User creates `/topups/TX_1` with `status: "Completed"`.
5. **Self-Approve Existing Pending Top-Up**: User updates `/topups/TX_1` from `"Pending"` to `"Completed"`.
6. **Re-Credit Terminal Top-Up**: Admin or user tries updating an already `"Completed"` top-up in `/topups/TX_1`.
7. **Shadow Ghost Field Injection**: User creates `/orders/ORD_1` including extra field `isAdmin: true` or `discountOverride: 100`.
8. **Cross-User PII Read**: Authenticated user A calls `get()` on `/users/{uidB}/private/info`.
9. **Blanket Query Scraping**: User runs `list` on `/orders` or `/topups` without `where('uid', '==', auth.uid)`.
10. **Fake Order Without Payment**: User creates `/orders/ORD_1` without deducting `priceMmk` in `/users/{uid}`.
11. **Non-Admin Announcement Creation**: Customer tries creating a document in `/announcements/UPD_FAKE`.
12. **Client-Spoofed Timestamp & Oversight-Sized ID**: User submits `createdAt: "2020-01-01"` or a 2KB document ID `a...a` to poison path rules.
