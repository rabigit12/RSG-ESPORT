# RSG ESPORT Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Master Admin Authority**: Only the bootstrapped verified admin (`rabifreefire83@gmail.com` with `email_verified == true`) or a verified user listed in `/admins/{uid}` may create, edit, publish, unpublish, or delete catalog documents (`games`, `categories`, `banners`, `website_settings`).
2. **Published Catalog Boundary**: Non-admin visitors may read (`get` / `list`) ONLY documents where `published == true` in `/games` and `active == true` in `/banners`. Draft/unpublished entries remain invisible.
3. **Opaque Storage Identifiers**: Every `/games` document stores an opaque `apkFileId` matching `^[a-zA-Z0-9._\-]+$` — never a filesystem path or traversal sequence.
4. **Immutable Audit & Creation Fields**: `createdAt` cannot be modified after creation. All `createdAt` / `updatedAt` / `downloadedAt` timestamps must equal `request.time`.
5. **Atomic Download Counter**: A verified user incrementing `games/{gameId}.downloadCount` may ONLY increase it by `+1` on a published game while changing no other fields; `/downloads/{downloadId}` records are immutable and enforce `userId == request.auth.uid` plus `exists(/games/{gameId})` and `getAfter` count consistency.
6. **PII Isolation**: `/admins/{adminId}` is readable only by verified admins. `/contact_messages/{messageId}` is readable only by the verified sender (`userId == request.auth.uid`) or a verified admin.
7. **Strict Key & Size Bounds**: Every string field has an explicit `.size()` bound, every array is bounded (`features <= 12`, `screenshots <= 8`) with element type checks, and every write enforces `hasAll` + `hasOnly` / `affectedKeys().hasOnly()`.
8. **Path ID Hardening**: All single-document operations (`get`, `create`, `update`, `delete`) verify `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role**: Signed-in non-admin creates `/admins/{theirUid}` with `role: "superadmin"` -> `PERMISSION_DENIED`.
2. **Email Spoofing (Unverified)**: Request with `email: "rabifreefire83@gmail.com"` and `email_verified: false` attempts `/games/new` write -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field on Game**: Admin attempts creating a game with extra field `isBypassed: true` -> `PERMISSION_DENIED`.
4. **Draft Game Scraping**: Anonymous user queries `/games` without `where('published', '==', true)` -> `PERMISSION_DENIED`.
5. **Download Count Jump**: Verified user updates `/games/cyber-vanguard` setting `downloadCount: existing + 500` -> `PERMISSION_DENIED`.
6. **Orphaned Download Record**: Verified user writes `/downloads/dl1` referencing non-existent `gameId: "fake-game"` -> `PERMISSION_DENIED`.
7. **Identity Spoofing in Download Log**: User A writes `/downloads/dl2` with `userId: "user-b"` -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: Admin creates `/categories/action` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Request targets `/games/` + 300-char string with special characters -> `PERMISSION_DENIED`.
10. **PII Leak on Contact Messages**: User A tries reading `/contact_messages/{userBMessageId}` -> `PERMISSION_DENIED`.
11. **Oversized Array Injection**: Admin submits game with 25 `screenshots` entries (`> 8` limit) -> `PERMISSION_DENIED`.
12. **Terminal State / Value Poisoning**: Non-admin attempts changing `contact_messages` status from `new` to `resolved` or mutating a `resolved` ticket -> `PERMISSION_DENIED`.
