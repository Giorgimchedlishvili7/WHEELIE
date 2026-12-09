# Security Specification — Cross-Device Global Leaderboard

## 1. Data Invariants
- Every document in `/leaderboard/{riderId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == riderId` and `data.uid == request.auth.uid`.
- No PII (email, phone, address, IP) is ever stored in `/leaderboard/{riderId}`.
- Scores (`score`, `autumnScore`, `snowScore`, `desertScore`, `nightScore`, `stuntParkScore`) are monotonic non-negative integers (`0 <= val <= 100000000`) and may never decrease on update.
- `uid` and `createdAt` are immutable once created.
- `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
- All strings (`name`, `bike`, `map`, `*Bike`) are strictly bounded in size (`name`: 1..14, `bike`/`map`: 1..32, `*Bike`: 0..32).
- No extra/shadow fields are allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Attack Payloads (All Must Be Denied)
1. **Unauthenticated Create**: `{ uid: "attacker", name: "HACK", score: 999999, ... }` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: Verified=false token attempting create -> `PERMISSION_DENIED`.
3. **Identity Spoofing Create**: `riderId == "victim"`, `uid == "victim"` while `request.auth.uid == "attacker"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Valid payload plus `isAdmin: true` or `verified: true` -> `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: `createdAt` or `updatedAt` set to a client-chosen past/future date instead of `request.time` -> `PERMISSION_DENIED`.
6. **Negative or Overflow Score**: `score: -10` or `score: 9999999999` -> `PERMISSION_DENIED`.
7. **Type Poisoning**: `score: "99999"` (string instead of int) or `name: 123` -> `PERMISSION_DENIED`.
8. **Resource Exhaustion (1MB String)**: `name` with 500 characters or `bike` with 10,000 characters -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Document ID containing invalid characters or > 128 chars -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering on Update**: Attempting to change `uid` or `createdAt` on update -> `PERMISSION_DENIED`.
11. **Score Rollback / Unauthorized Cross-User Update**: User B attempting to update User A's document -> `PERMISSION_DENIED`.
12. **Cross-User Delete**: Any user attempting to delete another user's leaderboard entry (or unauthenticated delete) -> `PERMISSION_DENIED`.
