# Security Specification — CAUNTER PIXEL Cloud Account Sync

## 1. Data Invariants
1. Every player profile document at `/users/{userId}` can only be read, created, or updated by its authenticated owner (`request.auth.uid == userId`) with `email_verified == true`.
2. Private PII (email, provider) is strictly isolated at `/users/{userId}/private/account` and can only be read/written by its verified owner.
3. No unauthenticated access or blanket `allow list` queries are permitted anywhere.
4. `uid` and `createdAt` are immutable once created.
5. `createdAt` and `updatedAt` must equal `request.time`.
6. Shadow/unknown fields are rejected via `hasAll` / `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
7. All strings and arrays have strict size bounds (`inventory.size() <= 100`, `loadout.size() == 5`, `displayName.size() <= 40`, `cash >= 0 && cash <= 10000000`).
8. Document IDs must pass `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, `size() <= 128`).
9. Subcollection `/users/{userId}/private/{docId}` enforces the Master Gate via parent existence check on `update` and `docId == 'account'`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read/write** on `/users/alice` -> denied.
2. **Cross-user profile read** (Bob reads `/users/alice`) -> denied.
3. **Cross-user PII read** (Bob reads `/users/alice/private/account`) -> denied.
4. **UID spoofing on create** (Alice creates `/users/alice` with `uid: "bob"`) -> denied.
5. **Shadow field injection** (Alice creates `/users/alice` with extra `isAdmin: true`) -> denied.
6. **Unverified email write** (`email_verified: false`) -> denied.
7. **List scraping** (`collection('users')` query without owner filter) -> denied.
8. **ID poisoning** (`/users/` + 200-char junk ID) -> denied.
9. **Client timestamp forgery** (`createdAt: new Date(2020, 0, 1)`) -> denied.
10. **Immutable field mutation** (Alice updates `uid` or `createdAt`) -> denied.
11. **Value poisoning** (`cash: -500` or `displayName: "A".repeat(200)` or `inventory: new Array(200).fill("x")`) -> denied.
12. **Invalid provider / private docId** (`/users/alice/private/other` or `provider: "password"`) -> denied.
