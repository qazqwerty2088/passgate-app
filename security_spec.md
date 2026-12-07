# passgate Firestore Security Specification

## 1. Data Invariants

1. **Default Deny**: No path is readable or writable unless explicitly matched.
2. **Identity Integrity**: Every document under `/users/{userId}` and `/users/{userId}/private/{docId}` must have `uid == request.auth.uid == userId`, with `request.auth.token.email_verified == true`.
3. **Initial Free Credit Grant Only**: On client `create` of `/users/{userId}`, `credits` MUST be `1` and pass/premium fields (`passExpiresAt`, `hasPremium`, `dailyPassCount`, `dailyPassDate`) must NOT be initialized.
4. **Entitlement Immutability Against Client Tampering**: Owner `update` operations on `/users/{userId}` can ONLY modify `displayName` and `updatedAt`, and `credits`, `passExpiresAt`, `hasPremium`, `dailyPassCount`, `dailyPassDate` must remain unchanged. Only `isAdmin()` may modify `credits`, `passExpiresAt`, or `hasPremium`.
5. **Payment Request Verification**: Users can only create `payment_requests` for themselves (`uid == request.auth.uid`, `email == request.auth.token.email`, `status == 'pending'`, price strictly matching `825`, `2500`, or `200`). Only `isAdmin()` can update `status` to `'approved'` or `'rejected'`, atomically updating `/users/{uid}` in the same batch (`getAfter(...)`).
6. **PII Isolation & Zero User List Queries**: `email` is isolated in `/users/{userId}/private/info`; blanket `list` on `/users` is disabled, and `list` on `/payment_requests` strictly enforces `existing().uid == request.auth.uid` or `isAdmin()`.
