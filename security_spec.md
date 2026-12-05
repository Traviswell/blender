# Firestore Security Rules Specification

## Data Invariants
1. Every document ID in `/users/{userId}`, `/scenes/{sceneId}`, and `/animations/{animationId}` must be `<= 128` characters matching `^[a-zA-Z0-9_-]+$`.
2. `/users/{userId}` contains private PII (`email`) and is readable/writable strictly by `request.auth.uid == userId` with verified email.
3. `/scenes/{sceneId}` and `/animations/{animationId}` enforce `ownerId == request.auth.uid` on create, read, list (`resource.data.ownerId == request.auth.uid`), update, and delete.
4. `ownerId` and `createdAt` are immutable once created (`incoming().ownerId == existing().ownerId` and `incoming().createdAt == existing().createdAt`).
5. `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates.
6. Every map uses strict `keys().hasAll(...) && keys().hasOnly(...)` allowlists on create and `affectedKeys().hasOnly(...)` on update to block shadow/ghost fields.
7. Arrays (`objects`, `tracks`) are bounded by `.size()` and validate their first element type (`map`), while all strings enforce `.size()` limits.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/scenes/scene_1` (`request.auth == null`).
2. Unverified email write (`request.auth.token.email_verified == false`).
3. Spoofed `ownerId` on create (`/scenes/scene_1` with `ownerId: "victim_uid"`).
4. Shadow/ghost field injection (`isAdmin: true` or `extraFlag: 1`) on create or update.
5. Reading another user's `/users/{otherUid}` profile (PII isolation breach).
6. Blanket `list` query on `/scenes` without `where('ownerId', '==', auth.uid)`.
7. Mutating immutable `ownerId` or `createdAt` during an update.
8. Client-forged `createdAt` or `updatedAt` timestamp (`!= request.time`).
9. Oversized ID poisoning (`sceneId` > 128 chars or containing invalid symbols).
10. Invalid `shadingMode` or `easing` enum injection (e.g., `shadingMode: "hacked"`).
11. Type poisoning on `objects` or `tracks` (passing string instead of list, or > 60 objects).
12. Deleting another user's `/scenes/{otherSceneId}` or `/animations/{otherAnimId}` document.
