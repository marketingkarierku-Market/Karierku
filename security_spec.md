# Karierku 2027 — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All paths outside explicitly defined collections (`admins`, `events2027`, `inquiries`) are denied for read and write.
2. **Ownership & Verified Identity**: Only email-verified authenticated users can create/update/delete `events2027` documents, and `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
3. **Public Visibility Boundary**: Unauthenticated visitors may read/list `events2027` documents **only** when `resource.data.isPublished == true`. Private drafts remain scoped to `ownerId` or verified admins.
4. **PII Isolation**: The `inquiries` collection stores contact PII (`email`, `phone`, `fullName`) and allows validated `create` with `status == 'baru'`, while `get`, `list`, `update`, and `delete` are strictly restricted to verified admins (`marketingkarierku@gmail.com` or UID present in `/admins/{uid}`).
5. **Terminal State Lock**: Once an `events2027` document reaches `status == 'selesai'`, non-admin owners cannot update or delete it. Only a verified admin may modify completed records.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change; `updatedAt` must equal `request.time` on creation and update.
7. **Strict Keys & Types**: Every create/update validates the exact key allowlist (`hasAll` + `hasOnly`), string `.size()` limits, integer bounds, regex IDs (`^[a-zA-Z0-9_\-]+$`), and allowed enum values.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Event Create**: Signed-in user `alice` creates `/events2027/ev_1` with `ownerId: "bob"`.
2. **Unverified Admin Spoofing**: User with `email: "marketingkarierku@gmail.com"` and `email_verified: false` reads `/inquiries/inq_1`.
3. **Shadow Field Injection on Event Create**: Payload adds `"isFeatured": true` outside allowlisted keys.
4. **Shadow Field Injection on Event Update**: Updating `title` while sneaking in `"ownerId": "other"`.
5. **Oversized ID Poisoning**: Document ID longer than 128 chars or containing invalid characters (`ev/../../x`).
6. **Invalid Year Date**: `dateStart: "2026-05-10"` failing regex `^2027-...`.
7. **Client Timestamp Tampering**: `createdAt` set to a forged past date instead of server `request.time`.
8. **Negative Budget / Zero Attendees**: `budgetIdr: -50000` or `targetAttendees: 0`.
9. **Terminal State Bypass**: Non-admin owner updates an event whose existing `status` is `'selesai'`.
10. **PII Leak on Inquiries List**: Signed-in non-admin user runs `list` on `/inquiries`.
11. **Inquiry Status Escalation on Create**: Anonymous user submits `/inquiries/inq_2` with `status: "dijadwalkan"` instead of `"baru"`.
12. **Privilege Escalation on Admins**: Regular user writes `/admins/{theirUid}` to grant themselves admin rights.

## 3. Relationship Mapping
- `/events2027/{eventId}` — Owned by `ownerId`; public read gated on `isPublished == true`; admin override via verified email or `/admins/{uid}`.
- `/inquiries/{inquiryId}` — Write-only public intake (`status == 'baru'`); read/manage exclusively by verified admins.
- `/admins/{userId}` — Managed exclusively by verified admins.
