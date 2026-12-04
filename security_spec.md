# Security Specification for Firestore Rules

## Data Invariants
1. Every document in `/users/{userId}` contains PII (`email`) and may only be read, created, or updated by `request.auth.uid == userId` with a verified email.
2. Public profiles in `/players/{userId}` contain zero PII and can only be written by the owner `request.auth.uid == userId`.
3. `friendRequests` may only be created by `fromUid == request.auth.uid` with `status == 'pending'`, immutable `fromUid`/`toUid`/`createdAt`, and only `toUid` may transition `pending` -> `accepted` or `rejected`.
4. `users/{userId}/friends/{friendUid}` may only be created/read/deleted by the parent owner `userId` (`get()` Master Gate verifies parent `/users/{userId}` exists).
5. All IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings/lists have strict `.size()` bounds, and timestamps enforce `request.time`.

## Adversarial Test Cases ("Dirty Dozen")
1. Unauthenticated read on `/users/{uid}` -> `PERMISSION_DENIED`.
2. Non-owner authenticated read on `/users/{otherUid}` (PII leak attempt) -> `PERMISSION_DENIED`.
3. Shadow update injecting extra key `isAdmin: true` into `/users/{uid}` -> `PERMISSION_DENIED`.
4. Type/size poisoning injecting 1MB string into `displayName` -> `PERMISSION_DENIED`.
5. Spoofed `uid` mismatch when creating `/players/{uid}` -> `PERMISSION_DENIED`.
6. Unverified email account (`email_verified == false`) attempting write -> `PERMISSION_DENIED`.
7. Creating friend request with `fromUid` set to another user -> `PERMISSION_DENIED`.
8. Creating friend request already marked `accepted` -> `PERMISSION_DENIED`.
9. Sender (`fromUid`) attempting to accept their own friend request -> `PERMISSION_DENIED`.
10. Updating a terminal (`accepted` / `rejected`) friend request -> `PERMISSION_DENIED`.
11. Listing all `friendRequests` without participant filter -> `PERMISSION_DENIED`.
12. Overlong ID path poisoning (`>128` chars or special characters) -> `PERMISSION_DENIED`.
