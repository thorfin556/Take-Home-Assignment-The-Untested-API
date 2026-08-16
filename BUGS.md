# Bug Report

Discovered via the Day 1 test suite (`tests/taskService.test.js`, `tests/tasks.test.js`).

---

## Bug 1: Pagination returns the wrong page (off-by-one offset)

**File:** `src/services/taskService.js`, `getPaginated()`

**Expected behavior:**
`GET /tasks?page=1&limit=10` should return the first 10 tasks. `page=2` should return the next 10, and so on — standard 1-indexed pagination.

**Actual behavior:**
```js
const getPaginated = (page, limit) => {
  const offset = page * limit;
  return tasks.slice(offset, offset + limit);
};
```
`offset` is computed as `page * limit`. With `page=1, limit=10`, `offset` is `10`, so the *first page skips the first 10 tasks* and returns tasks 11–20 instead. Every page is shifted forward by one full page's worth of results, and the true first `limit` tasks are never returned by any page.

**How discovered:**
Unit test `getPaginated > first page (page=1) returns the first limit tasks` failed — expected `Task 1` as the first result, got `Task 11`. A second test (`returns a different slice for another page`) also failed because page 2 came back short (5 items instead of 10), confirming the whole page is shifted.

**Fix:**
Use 1-indexed math:
```js
const getPaginated = (page, limit) => {
  const safePage = Math.max(1, page);
  const offset = (safePage - 1) * limit;
  return tasks.slice(offset, offset + limit);
};
```
(`Math.max(1, page)` also guards against `page=0` or negative page numbers producing a negative offset.)

**Severity:** High — this breaks every paginated request in production; the route (`GET /tasks?page=&limit=`) always hands back the wrong slice of data.

---

## Bug 2: Status filter does substring matching instead of exact matching

**File:** `src/services/taskService.js`, `getByStatus()`

**Expected behavior:**
`GET /tasks?status=todo` should return only tasks whose status is exactly `"todo"`.

**Actual behavior:**
```js
const getByStatus = (status) => tasks.filter((t) => t.status.includes(status));
```
Uses `String.prototype.includes()`, a substring check, not equality. Since `"todo"` and `"done"` both contain `"do"`, filtering by `status=do` (or any other substring shared between valid statuses) returns tasks from multiple different statuses. It also means a client could unintentionally match more than one status by querying a common substring.

**How discovered:**
Unit test `getByStatus > does not match statuses that merely contain the search string as a substring` failed — querying `"do"` returned 2 tasks (one `todo`, one `done`) instead of 0.

**Fix:**
```js
const getByStatus = (status) => tasks.filter((t) => t.status === status);
```

**Severity:** Medium — in normal use the client always sends a full valid status string (`todo`, `in_progress`, `done`), which happen not to be substrings of each other except for the `do`/`todo`/`done` overlap, so this may not surface often in practice, but it's a latent correctness bug and a landmine for future status values.

---

## Bug 3: Completing a task silently resets its priority to "medium"

**File:** `src/services/taskService.js`, `completeTask()`

**Expected behavior:**
Marking a task complete (`PATCH /tasks/:id/complete`) should only change `status` to `done` and set `completedAt`. Fields unrelated to completion — like `priority` — shouldn't change.

**Actual behavior:**
```js
const updated = {
  ...task,
  priority: 'medium',
  status: 'done',
  completedAt: new Date().toISOString(),
};
```
`priority` is unconditionally overwritten to `'medium'`, even if the task was `high` or `low` priority before completion. A high-priority task loses that information the moment it's completed.

**How discovered:**
Noticed while reading `completeTask()` during Day 1 review, then confirmed by creating a `high`-priority task and completing it in a test — the completed task's `priority` came back as `'medium'` instead of `'high'`.

**Fix:**
```js
const updated = {
  ...task,
  status: 'done',
  completedAt: new Date().toISOString(),
};
```
(simply drop the `priority: 'medium'` override).

**Severity:** Medium — doesn't crash anything, but silently corrupts historical data (you lose the true priority of every completed task), which could skew reporting/stats built on priority later.

---

## Summary

| # | Bug | File | Severity | Fixed this round? |
|---|-----|------|----------|--------------------|
| 1 | Pagination offset off-by-one | `taskService.js: getPaginated` | High | ✅ Yes |
| 2 | Status filter substring match | `taskService.js: getByStatus` | Medium | ❌ No (documented, left for follow-up) |
| 3 | `completeTask` resets priority | `taskService.js: completeTask` | Medium | ❌ No (documented, left for follow-up) |

Bug 1 was picked to fix because it's the highest severity (pagination is completely broken, not just an edge case) and the fix is small and self-contained.
