# Take-Home Assignment — The Untested API

A 2-day take-home assignment. You'll read unfamiliar code, write tests, track down bugs, and ship a small feature.

Read **[ASSIGNMENT.md](./ASSIGNMENT.md)** for the full brief before you start.

---

## A note on AI tools

You're welcome to use AI tools. What we're evaluating is your ability to read and reason about unfamiliar code — so your submission should reflect your own understanding, not just generated output.

Concretely:
- For each bug you report: include where in the code it lives and why it happens
- For the feature you implement: briefly explain the design decisions you made
- If something surprised you or you had to make a tradeoff, say so

---

## Getting Started

**Prerequisites:** Node.js 18+

```bash
cd task-api
npm install
npm start        # runs on http://localhost:3000
```

**Tests:**

```bash
npm test           # run test suite
npm run coverage   # run with coverage report
```

---

## Project Structure

```
task-api/
  src/
    app.js                  # Express app setup
    routes/tasks.js         # Route handlers
    services/taskService.js # Business logic + in-memory data store
    utils/validators.js     # Input validation helpers
  tests/                    # Your tests go here
  package.json
  jest.config.js
ASSIGNMENT.md               # Full brief — read this first
```

> The data store is in-memory. It resets every time the server restarts.

---

## API Reference

| Method   | Path                      | Description                              |
|----------|---------------------------|------------------------------------------|
| `GET`    | `/tasks`                  | List all tasks. Supports `?status=`, `?page=`, `?limit=` |
| `POST`   | `/tasks`                  | Create a new task                        |
| `PUT`    | `/tasks/:id`              | Full update of a task                    |
| `DELETE` | `/tasks/:id`              | Delete a task (returns 204)              |
| `PATCH`  | `/tasks/:id/complete`     | Mark a task as complete                  |
| `GET`    | `/tasks/stats`            | Counts by status + overdue count         |
| `PATCH`  | `/tasks/:id/assign`       | **Assign a task to a user** _(to implement)_ |

### Task shape

```json
{
  "id": "uuid",
  "title": "string",
  "description": "string",
  "status": "pending | in-progress | completed",
  "priority": "low | medium | high",
  "dueDate": "ISO 8601 or null",
  "completedAt": "ISO 8601 or null",
  "createdAt": "ISO 8601"
}
```

### Sample requests

**Create a task**
```bash
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Write tests", "priority": "high"}'
```

**List tasks with filter**
```bash
curl "http://localhost:3000/tasks?status=pending&page=1&limit=10"
```

**Mark complete**
```bash
curl -X PATCH http://localhost:3000/tasks/<id>/complete
```

---

## What to Submit

See [ASSIGNMENT.md](./ASSIGNMENT.md) for full submission requirements. At minimum, include:

- **Test files** — covering the endpoints and edge cases you identified
- **Bug report** — what you found, where in the code, and why it's a bug (not just symptoms)
- **At least one fix** — with a note on your approach
- **`PATCH /tasks/:id/assign` implementation** — plus a short explanation of any design decisions (validation, edge cases, etc.)


---

## Day 1 — Testing

### Test Suite

Two test files were added:

- `task-api/tests/taskService.test.js` — unit tests for the task service
- `task-api/tests/tasks.test.js` — integration tests for the API routes using Supertest

The test suite covers the happy path for all existing endpoints along with validation and not-found edge cases.

### Test Results

```text
Test Suites: 1 failed, 1 passed, 2 total
Tests:       3 failed, 38 passed, 41 total
```

The three failing tests intentionally expose bugs in the existing implementation. These bugs were not fixed during Day 1.

### Test Coverage

Coverage was generated using:

```bash
npm run coverage
```

| Metric | Coverage |
|---|---:|
| Statements | 94.77% |
| Branches | 86.66% |
| Functions | 92.30% |
| Lines | 94.26% |

Overall statement coverage is **94.77%**, exceeding the assignment's 80% target.

---

## Day 2 — Bug Fix

### Fixed Bug: Pagination Offset

The pagination bug was fixed in `src/services/taskService.js`.

The original implementation calculated the offset as:

```js
const offset = page * limit;
```

For 1-indexed pages, this caused page 1 to skip the first `limit` tasks.

The calculation was changed to:

```js
const offset = (page - 1) * limit;
```

This correctly returns the expected tasks for each page.

---

## Day 2 — New Feature

### PATCH /tasks/:id/assign

Added the new task assignment endpoint:

```text
PATCH /tasks/:id/assign
```

Request body:

```json
{
  "assignee": "Asim"
}
```

### Behavior

- Returns `200` with the updated task when assignment succeeds.
- Returns `400` when `assignee` is missing, not a string, empty, or whitespace-only.
- Returns `404` when the task does not exist.
- Allows reassignment when a task already has an assignee.

### Design Decision

I chose to allow reassignment because assigning a task can also be treated as updating its current assignee. This keeps the endpoint simple while allowing an existing assignment to be changed explicitly.

---

## Submission Notes

### What I'd Test Next

With more time, I would add tests for additional pagination boundary conditions, more invalid request payloads, and interactions between task updates, completion, overdue calculations, and assignment behavior. I would also add tests for unexpected internal errors and error-handling middleware.

### What Surprised Me

The most surprising part of the codebase was that the existing API contained multiple behavioral issues despite being relatively small. The tests exposed an incorrect pagination offset and substring-based status filtering that were not immediately obvious from the API surface.

### Questions Before Shipping to Production

Before shipping, I would clarify the expected pagination semantics, whether tasks should be allowed to be reassigned after being assigned, whether task status and priority transitions have additional business rules, and what the expected behavior should be for unexpected service or internal errors.