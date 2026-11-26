# Porster Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`users_public`, `users_private`, `games`, `reviews`, `libraries`, `community_posts`, `notifications`) strictly binds its owner UID (`uid`, `developerUid`, `authorUid`, `userId`) to `request.auth.uid` on creation and forbids changing owner UID on update.
2. **PII Isolation**: User email addresses and verification metadata live exclusively in `users_private/{userId}` and are readable/writable only by the owning user or an admin. Public profiles in `users_public/{userId}` contain zero PII.
3. **Master Gate on Reviews**: A review in `games/{gameId}/reviews/{reviewId}` can only be created when the parent `/games/{gameId}` document exists.
4. **Immutable Creation Timestamps**: `createdAt` is validated against `request.time` on creation and locked immutable on all updates.
5. **Bounded Payload & Path IDs**: All document IDs match `^[a-zA-Z0-9_\-]+$` up to 128–260 chars, all strings have explicit `.size()` ceilings, and `tags` arrays are capped at 8 strings.

## 2. Adversarial Test Vectors ("Dirty Dozen")
1. **Identity Spoofing on Game Publish**: Create `/games/g1` with `developerUid: "victim_uid"` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Public Profile**: Create `/users_public/u1` with extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
3. **PII Cross-Read**: User A attempts `get` on `/users_private/userB` -> `PERMISSION_DENIED`.
4. **Query Scraping on Private Notifications**: User A attempts `list` on `/notifications` without scoping `where('userId', '==', auth.uid)` -> `PERMISSION_DENIED`.
5. **Query Scraping on Library**: User A attempts `list` on `/libraries` without `where('uid', '==', auth.uid)` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/games/invalid..id/with/slashes` or 1.5KB ID -> `PERMISSION_DENIED`.
7. **Unverified Email Write**: User with `email_verified: false` attempts to publish a game or review -> `PERMISSION_DENIED`.
8. **Orphan Review Creation**: Create `/games/nonexistent_game/reviews/r1` -> `PERMISSION_DENIED`.
9. **Rating Out-of-Bounds**: Create review with `rating: 99` or `rating: 0` -> `PERMISSION_DENIED`.
10. **Owner Hijack on Update**: Update `/games/g1` trying to alter `developerUid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Play Counter**: Update `/games/g1` setting `playCount: "hacked"` or `playCount: -5` -> `PERMISSION_DENIED`.
12. **Unbounded Tag Array**: Create `/games/g1` with 50 tags -> `PERMISSION_DENIED`.
