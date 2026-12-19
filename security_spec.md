# MINDPIP Security Specification & Dirty Dozen Payloads

## Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}/...` can only be read or written by the authenticated verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or a verified admin.
2. **Developer / Admin Gate**: `systemConfig/status` is readable so signed-out visitors and traders see the maintenance screen when the app is taken down for updates, but ONLY a verified admin (`macreygichiri08@gmail.com` with `email_verified == true`, or a UID in `/admins/{uid}`) may write `systemConfig`, `changelog`, `systemLogs`, or `admins`.
3. **Immutability**: `ownerId` and `createdAt` can never change on update. `auditLogs`, `systemLogs`, and `aiReviews` are immutable (no client update/delete except owner deleting their own review).
4. **No PII Leakage**: User emails and display names live exclusively inside `/users/{userId}/private/profile`, restricted to owner or admin.
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
6. **Volume & Type Safety**: All strings enforce explicit `.size()` bounds; all arrays enforce `.size() <= MAX`; all document IDs enforce `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.
7. **Shadow Field Prevention**: Every `create` uses `hasAll()` + `hasOnly()`; every `update` uses `affectedKeys().hasOnly()`.

## Dirty Dozen Payloads
1. **Cross-tenant read**: User B attempts to `get` `/users/userA/entries/e1` → `PERMISSION_DENIED`.
2. **Identity spoofing on create**: User A creates `/users/userA/entries/e2` with `ownerId: "userB"` → `PERMISSION_DENIED`.
3. **Self-assigned admin**: User B creates `/admins/userB` → `PERMISSION_DENIED`.
4. **Unverified email admin spoof**: Auth token with `email: "macreygichiri08@gmail.com"` and `email_verified: false` attempts to write `/systemConfig/status` → `PERMISSION_DENIED`.
5. **Shadow field injection on create**: User A adds `isVerified: true` on `/users/userA/notebooks/n1` → `PERMISSION_DENIED`.
6. **Shadow field injection on update**: User A adds `secretFlag: true` while updating `/users/userA/entries/e1` → `PERMISSION_DENIED`.
7. **ID poisoning**: User A creates `/users/userA/notebooks/` with a 200-char ID or invalid chars (`../admin`) → `PERMISSION_DENIED`.
8. **Immutable field hijack**: User A updates `ownerId` or `createdAt` on `/users/userA/entries/e1` → `PERMISSION_DENIED`.
9. **Client timestamp forgery**: User A creates `/users/userA/entries/e3` with client timestamp instead of `request.time` → `PERMISSION_DENIED`.
10. **Audit log tampering**: User A attempts to `update` or `delete` `/users/userA/auditLogs/a1` → `PERMISSION_DENIED`.
11. **Oversized string DoS**: User A sets `title` to 5,000 chars on `/users/userA/entries/e1` → `PERMISSION_DENIED`.
12. **Non-admin maintenance toggle**: Regular user updates `/systemConfig/status` `mode: "maintenance"` → `PERMISSION_DENIED`.
