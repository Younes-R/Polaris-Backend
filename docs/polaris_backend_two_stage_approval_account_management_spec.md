# Polaris Backend — Two-Stage Approval & Account Management Spec

## 1. Context & Token-Saving Rules (READ FIRST)

- **Prisma schema and migrations are ALREADY applied.** Do **not** modify `prisma/schema.prisma`, do **not** run `prisma migrate dev`, and do **not** run `prisma generate` unless imports fail.
- **No repo-wide exploration.** Open **only** the exact files listed below:
  - `src/auth/auth.service.ts`, `src/auth/roles.guard.ts`, `src/auth/roles.decorator.ts`
  - `src/auth/google/google-auth.service.ts`
  - `src/users/users.controller.ts`, `src/users/users.service.ts`, `src/users/dto/create-user.dto.ts`
  - `src/assignments/assignments.controller.ts`, `src/assignments/assignments.service.ts`
  - `src/assignments/dto/create-assignment.dto.ts`, `src/assignments/dto/get-assignment-query.dto.ts`, `src/assignments/dto/review-assignment.dto.ts`
  - `src/mail/email-notification.worker.ts`, `src/mail/interfaces/email-job.interface.ts`
- **Philosophy: "Add, don't modify."** Keep the existing `LAB_MEMBER` → `ADMIN` workflow intact with minimal, targeted diffs.
- **Output requirement:** After implementing, output **only** the final changed DTO/response shapes and endpoint list so the frontend agent can sync without guessing.

---

## 2. Already-Applied Prisma Schema Contract

- Generated Prisma client lives in `src/generated/prisma` (enums in `src/generated/prisma/enums.ts`).
- `UserRole`: `ADMIN`, `LAB_MEMBER`, `WAITING_ASSIGNMENT`, `INTERN`
- `User`:
  - `userId: Int` (`@id`)
  - `role: UserRole`
  - `supervisorId: Int?` (nullable FK → `User.userId`, relation `"InternSupervisor"`)
  - `supervisedUsers: User[]`
- `ResourceAssignmentRequestStatus`:
  - Existing: `PENDING`, `PARTIALLY_APPROVED`, `APPROVED`, `REFUSED`, `CANCELED`
  - Added: `PENDING_SUPERVISOR`, `PENDING_ADMIN`
- `ResourceAssignmentRequest`:
  - Primary key: `ResourceAssignmentRequestId: Int` (**uppercase `R`**)
  - `reviewedByUserId: Int?` (kept for **ADMIN** final review)
  - `reviewedByUserId2: Int?` (new, for **supervisor `LAB_MEMBER`** stage-1 review)

---

## 3. Exact File-by-File Changes

### A. Default Role on Signup (`WAITING_ASSIGNMENT`)

- **`src/users/users.service.ts`** (`create`) and **`src/auth/google/google-auth.service.ts`**:
  - Assign `role: UserRole.WAITING_ASSIGNMENT` for newly created users instead of `LAB_MEMBER`.
  - Leave existing users untouched.

### B. Guards & Authorization

- **`src/auth/roles.guard.ts`** (and controller `@Roles(...)` decorators as needed):
  - Ensure `WAITING_ASSIGNMENT` users receive `403 Forbidden` on resource, catalog mutation, acquisition, item, and assignment-request endpoints.
  - Allow `WAITING_ASSIGNMENT` to call only auth/profile endpoints.
  - Keep `INTERN` able to submit and view their own assignment requests.
  - Keep `LAB_MEMBER` able to submit their own requests directly to `ADMIN` **and** review requests from interns where `requester.supervisorId === currentUser.userId`.

### C. Account Management (`src/users/*`)

- **`src/users/users.controller.ts` & `src/users/users.service.ts`**:
  - Add admin-only `GET /users` (if not already present) returning `userId`, `firstName`, `lastName`, `email`, `role`, `supervisorId`, and basic supervisor info (`firstName`, `lastName`).
  - Add admin-only `PATCH /users/:id/role` (create a small DTO like `src/users/dto/update-user-role.dto.ts`):
    - Accepts `{ role: UserRole; supervisorId?: number | null }`.
    - If `role === INTERN`: require `supervisorId` referencing an existing user with `role === LAB_MEMBER`.
    - If `role !== INTERN`: force `supervisorId: null`.

### D. Two-Stage Approval Workflow (`src/assignments/*`)

1. **Create (`src/assignments/assignments.service.ts`):**
   - Block `WAITING_ASSIGNMENT` with `403 Forbidden`.
   - If requester is `LAB_MEMBER`: set `status = PENDING_ADMIN` (keeping compatibility with existing `PENDING` checks).
   - If requester is `INTERN`: verify `requester.supervisorId` is non-null, then set `status = PENDING_SUPERVISOR`.

2. **List scoping (`GET` in `src/assignments/assignments.controller.ts` & `assignments.service.ts`, using `get-assignment-query.dto.ts`):**
   - `ADMIN`: return requests from `LAB_MEMBER`, **or** from `INTERN` where status is **not** `PENDING_SUPERVISOR`.
   - `LAB_MEMBER`: return requests where `userId === currentUser.userId` **OR** `user.supervisorId === currentUser.userId`. (Optionally support `?scope=mine | supervised` while enforcing ownership server-side.)
   - `INTERN`: return only requests where `userId === currentUser.userId`.
   - `WAITING_ASSIGNMENT`: return `403 Forbidden` or empty array.

3. **Supervisor review (new, additive):**
   - Add `PATCH /assignments/:id/supervisor-review` (matching the existing controller route prefix in `assignments.controller.ts`).
   - Allowed only for `LAB_MEMBER` where `request.user.supervisorId === currentUser.userId` and `status === PENDING_SUPERVISOR`.
   - Accepts `{ decision: 'APPROVE' | 'REFUSE' }`.
   - On `APPROVE`: set `status = PENDING_ADMIN`, `reviewedByUserId2 = currentUser.userId`, and enqueue `ASSIGNMENT_CREATED` to `ADMIN` with `stage: 'ADMIN_REVIEW'`.
   - On `REFUSE`: set `status = REFUSED`, `reviewedByUserId2 = currentUser.userId`.

4. **Admin review (existing):**
   - Keep writing `reviewedByUserId = currentUser.userId`.
   - Reject with `400`/`403` if the request is still in `PENDING_SUPERVISOR`.

### E. Single `pgmq` Queue (`src/mail/*`)

- Keep the single queue defined in `src/pgmq/enums/queue-name.enum.ts` (`email_notifications_queue`).
- In **`src/mail/interfaces/email-job.interface.ts`**: extend the existing `ASSIGNMENT_CREATED` payload with optional fields:
  - `stage?: 'SUPERVISOR_REVIEW' | 'ADMIN_REVIEW'`
  - `recipientEmail?: string`
- Enqueue **after** the Prisma transaction commits:
  - `LAB_MEMBER` creates request → `ASSIGNMENT_CREATED` (`stage: 'ADMIN_REVIEW'`) to `ADMIN`.
  - `INTERN` creates request → `ASSIGNMENT_CREATED` (`stage: 'SUPERVISOR_REVIEW'`) to the intern's supervisor.
  - Supervisor approves intern request → `ASSIGNMENT_CREATED` (`stage: 'ADMIN_REVIEW'`) to `ADMIN`.
- In **`src/mail/email-notification.worker.ts`**: treat missing `stage` as `'ADMIN_REVIEW'` for backward compatibility.

---

## 4. Verification Checklist

- [ ] New signup (local & Google) creates user with `WAITING_ASSIGNMENT`.
- [ ] `WAITING_ASSIGNMENT` gets `403` on resource/request mutations.
- [ ] Admin cannot assign `INTERN` without a valid `LAB_MEMBER` `supervisorId`.
- [ ] `INTERN` request starts at `PENDING_SUPERVISOR`, sets `reviewedByUserId2` on supervisor review, escalates to `PENDING_ADMIN`, and emails supervisor first then admin.
- [ ] `LAB_MEMBER` request skips supervisor straight to `PENDING_ADMIN` and uses `reviewedByUserId`.
- [ ] `GET` assignments strictly enforces role scoping.
