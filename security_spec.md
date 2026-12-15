# LEVELED — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` is strictly denied for both reads and writes.
2. **Three-Role Enforcement (Verified Email Mandatory)**:
   - **Owner (`isOwner`)**: Verified Google Auth token where `request.auth.token.email.lower() == 'ronaksingh3024@gmail.com'` and `email_verified == true`. Full CRUD across `/games`, `/contributors`, `/wishlist`, `/settings/featured`, and read/create on `/gameRevisions`.
   - **Active Approved Contributor (`isApprovedContributor`)**: Verified Google Auth token whose exact lowercased email exists in `/contributors/{email}` with `status == 'active'`. Can create `/games/{gameId}` with `ownerId == request.auth.uid` and `createdByUid == request.auth.uid`, and can update/delete ONLY `/games/{gameId}` entries they created (never another person's review). Also granted full CRUD on `/wishlist/{itemId}` (Want to Play), full write on `/settings/featured`, and read/append on `/gameRevisions/{revisionId}`. Revoking status (`status == 'revoked'`) instantly blocks all writes synchronously via Master Gate lookup.
   - **Public Visitor / Unapproved Google User / Unverified User**: Read-only access to `/games`, `/wishlist`, and `/settings/featured`. Zero write access anywhere. Zero read access to `/contributors` (other than a verified user reading their own email key to verify invite status) and zero read access to `/gameRevisions`.
3. **PII Isolation (Zero Email Leakage)**:
   - Contributor emails live strictly inside `/contributors/{emailKey}`.
   - `allow list` on `/contributors` is restricted strictly to `isOwner()`.
   - `allow get` on `/contributors/{emailKey}` is restricted to `isOwner()` OR a verified user whose `request.auth.token.email.lower() == emailKey`.
   - Public `/games/{gameId}` documents only store public `authorDisplayName` (max 80 chars, never an email).
4. **Immutable Ownership & Timestamps**:
   - On `/games/{gameId}` update: `id`, `ownerId`, `createdByUid` (once set), and `createdAt` cannot be modified. `updatedAt` must equal `request.time`.
   - Contributors cannot spoof `ownerId` or `createdByUid` on create, nor reassign ownership on update, nor edit/delete any other author's review.
5. **Collaborative Wishlist & Site Settings**:
   - `/wishlist/{itemId}` and `/settings/featured` allow writes for `isOwner() || isApprovedContributor()`, preserving immutable `ownerId`/`createdAt` on wishlist updates and strictly rejecting unapproved or revoked accounts.
6. **Immutable Revision History**:
   - `/gameRevisions/{revisionId}` allows `get` and `list` for `isOwner() || isApprovedContributor()`, `create` atomically during review edits/deletes for `isOwner()` or `isApprovedContributor()` on their own existing `/games/{reviewId}` document (using parameterized `$(reviewId)` path lookups), and permanently forbids `update` and `delete` (`allow update, delete: if false;`).
7. **Anti-Update-Gap & Resource Bounds**:
   - Every write evaluates a standalone `isValid[Entity]()` blueprint checking required keys, strict `hasOnly()` allowlists, field types, string/list size caps, and path ID regexes (`isValidId` / `isValidEmailDocId`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unapproved Verified User Creating a Game**: Signed-in verified user `stranger@gmail.com` (not in `/contributors`) attempts `create` on `/games/stranger-game`.
2. **Email Spoofing (Unverified Owner)**: User with `email: 'ronaksingh3024@gmail.com'` and `email_verified: false` attempts `create` on `/games/spoof-game` or `list` on `/contributors`.
3. **Revoked Contributor Write Attempt**: User `revoked@example.com` whose `/contributors/revoked@example.com` doc has `status: 'revoked'` attempts `create`/`update` on `/games/own-game` or `/wishlist/wish-1`.
4. **Cross-Author Edit Attack**: Active contributor `friendA@example.com` (`uid: 'uid-a'`) attempts `update` or `delete` on `/games/owner-game` (owned by `owner-uid`) or `/games/friend-b-game` (owned by `uid-b`).
5. **Ownership Hijack / Impersonation on Create**: Active contributor `uid-a` attempts `create` on `/games/hijack-1` with `ownerId: 'owner-uid'` or `createdByUid: 'owner-uid'`.
6. **Ownership Field Mutation on Update**: Active contributor `uid-a` updates their own `/games/friend-a-game` attempting to alter `createdByUid`, `ownerId`, or `createdAt`.
7. **PII Blanket Scraping on `/contributors`**: Public visitor OR active contributor `friendA@example.com` attempts `list` on `/contributors` or `get` on `/contributors/friendB@example.com`.
8. **Self-Promotion / Status Tampering on `/contributors`**: Active or revoked contributor attempts `update` on `/contributors/self@example.com` setting `status: 'active'` or changing `displayName` or `invitedByUid`.
9. **Unapproved User Writing to Wishlist or Site Settings**: Unapproved verified user or public visitor attempts `create`/`update`/`delete` on `/wishlist/wish-1` or `/settings/featured`.
10. **Revision History Tampering or Deletion**: Owner OR contributor attempts `update` or `delete` on `/gameRevisions/rev-1`, or public/unapproved user attempts `list`/`get` on `/gameRevisions`.
11. **Shadow Field Injection ("Ghost Field")**: Owner or contributor includes extra undeclared key `isAdmin: true` or `role: 'owner'` in `/games/{id}` create/update or `/contributors/{email}` create.
12. **Resource Poisoning & Client Timestamp Forgery**: Contributor sends a 2KB document ID (`../bad/id`), a 10,000-char `overallThoughts`, 25 `genres`, or a backdated client timestamp (`createdAt != request.time`).
