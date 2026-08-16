const taskService = require('../src/services/taskService');

beforeEach(() => {
  taskService._reset();
});

describe('create', () => {
  test('creates a task successfully and stores it', () => {
    const task = taskService.create({ title: 'Write tests' });

    expect(task.title).toBe('Write tests');
    expect(taskService.getAll()).toHaveLength(1);
    expect(taskService.getAll()[0]).toEqual(task);
  });

  test('generates a unique id', () => {
    const a = taskService.create({ title: 'A' });
    const b = taskService.create({ title: 'B' });

    expect(a.id).toBeDefined();
    expect(typeof a.id).toBe('string');
    expect(a.id).not.toBe(b.id);
  });

  test('applies default values when not provided', () => {
    const task = taskService.create({ title: 'Defaults' });

    expect(task.description).toBe('');
    expect(task.status).toBe('todo');
    expect(task.priority).toBe('medium');
    expect(task.dueDate).toBeNull();
    expect(task.completedAt).toBeNull();
    expect(task.createdAt).toBeDefined();
  });

  test('respects custom values when provided', () => {
    const task = taskService.create({
      title: 'Custom',
      description: 'A custom task',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2099-01-01T00:00:00.000Z',
    });

    expect(task.description).toBe('A custom task');
    expect(task.status).toBe('in_progress');
    expect(task.priority).toBe('high');
    expect(task.dueDate).toBe('2099-01-01T00:00:00.000Z');
  });
});

describe('findById', () => {
  test('returns the matching task', () => {
    const created = taskService.create({ title: 'Findable' });

    const found = taskService.findById(created.id);

    expect(found).toEqual(created);
  });

  test('returns undefined for a nonexistent id', () => {
    const found = taskService.findById('does-not-exist');

    expect(found).toBeUndefined();
  });
});

describe('getByStatus', () => {
  test('returns tasks matching the given status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'done' });
    taskService.create({ title: 'C', status: 'todo' });

    const result = taskService.getByStatus('todo');

    expect(result).toHaveLength(2);
    expect(result.every((t) => t.status === 'todo')).toBe(true);
  });

  test('returns an empty array when no tasks match', () => {
    taskService.create({ title: 'A', status: 'todo' });

    const result = taskService.getByStatus('done');

    expect(result).toEqual([]);
  });

  // POSSIBLE BUG - do not fix (Day 1 scope):
  // getByStatus() uses String.prototype.includes() instead of an exact
  // equality check. This means a status filter can match unrelated
  // statuses that merely contain the same substring. Left failing to
  // document the behavior discovered by this test.
  test('does not match statuses that merely contain the search string as a substring', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'done' });

    // "do" is a substring of both "todo" and "done"
    const result = taskService.getByStatus('do');

    expect(result).toHaveLength(0);
  });
});

describe('getPaginated', () => {
  beforeEach(() => {
    for (let i = 1; i <= 25; i++) {
      taskService.create({ title: `Task ${i}` });
    }
  });

  // Bug fix (Day 2, see BUGS.md #1): getPaginated() previously computed
  // offset as `page * limit`, which skipped the first page of results
  // entirely for 1-indexed pages. Fixed to `(page - 1) * limit`.
  test('first page (page=1) returns the first `limit` tasks', () => {
    const result = taskService.getPaginated(1, 10);

    expect(result).toHaveLength(10);
    expect(result[0].title).toBe('Task 1');
    expect(result[9].title).toBe('Task 10');
  });

  test('returns the next slice for page 2', () => {
    const page1 = taskService.getPaginated(1, 10);
    const page2 = taskService.getPaginated(2, 10);

    expect(page2).toHaveLength(10);
    expect(page2[0].title).toBe('Task 11');
    expect(page2[9].title).toBe('Task 20');
    expect(page2).not.toEqual(page1);
  });

  test('last page returns the remaining partial slice', () => {
    const page3 = taskService.getPaginated(3, 10);

    expect(page3).toHaveLength(5);
    expect(page3[0].title).toBe('Task 21');
    expect(page3[4].title).toBe('Task 25');
  });

  test('returns an empty array when requesting a page beyond available data', () => {
    const result = taskService.getPaginated(100, 10);

    expect(result).toEqual([]);
  });

  test('treats page 0 or negative page numbers as page 1', () => {
    const page1 = taskService.getPaginated(1, 10);
    const pageZero = taskService.getPaginated(0, 10);

    expect(pageZero).toEqual(page1);
  });
});

describe('getStats', () => {
  test('counts tasks by status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'todo' });
    taskService.create({ title: 'C', status: 'in_progress' });
    taskService.create({ title: 'D', status: 'done' });

    const stats = taskService.getStats();

    expect(stats.todo).toBe(2);
    expect(stats.in_progress).toBe(1);
    expect(stats.done).toBe(1);
  });

  test('counts overdue tasks (past due date, not done)', () => {
    taskService.create({
      title: 'Overdue',
      status: 'todo',
      dueDate: '2000-01-01T00:00:00.000Z',
    });
    taskService.create({
      title: 'Not overdue',
      status: 'todo',
      dueDate: '2099-01-01T00:00:00.000Z',
    });

    const stats = taskService.getStats();

    expect(stats.overdue).toBe(1);
  });

  test('does not count completed tasks as overdue even if past due date', () => {
    const task = taskService.create({
      title: 'Completed but past due',
      status: 'todo',
      dueDate: '2000-01-01T00:00:00.000Z',
    });
    taskService.completeTask(task.id);

    const stats = taskService.getStats();

    expect(stats.overdue).toBe(0);
    expect(stats.done).toBe(1);
  });
});

describe('update', () => {
  test('updates an existing task', () => {
    const created = taskService.create({ title: 'Original' });

    const updated = taskService.update(created.id, { title: 'Updated' });

    expect(updated.title).toBe('Updated');
    expect(taskService.findById(created.id).title).toBe('Updated');
  });

  test('updates only the given fields and preserves the rest', () => {
    const created = taskService.create({
      title: 'Original',
      description: 'Keep me',
      priority: 'low',
    });

    const updated = taskService.update(created.id, { title: 'New title' });

    expect(updated.title).toBe('New title');
    expect(updated.description).toBe('Keep me');
    expect(updated.priority).toBe('low');
  });

  test('returns null for a nonexistent task', () => {
    const result = taskService.update('does-not-exist', { title: 'X' });

    expect(result).toBeNull();
  });
});

describe('remove', () => {
  test('removes an existing task and returns true', () => {
    const created = taskService.create({ title: 'To be removed' });

    const result = taskService.remove(created.id);

    expect(result).toBe(true);
    expect(taskService.findById(created.id)).toBeUndefined();
  });

  test('returns false when removing a nonexistent task', () => {
    const result = taskService.remove('does-not-exist');

    expect(result).toBe(false);
  });
});

describe('assignTask', () => {
  test('sets the assignee on an existing task', () => {
    const created = taskService.create({ title: 'To assign' });

    const assigned = taskService.assignTask(created.id, 'Alex');

    expect(assigned.assignee).toBe('Alex');
    expect(taskService.findById(created.id).assignee).toBe('Alex');
  });

  test('overwrites an existing assignee on reassignment', () => {
    const created = taskService.create({ title: 'To reassign' });
    taskService.assignTask(created.id, 'Alex');

    const reassigned = taskService.assignTask(created.id, 'Jordan');

    expect(reassigned.assignee).toBe('Jordan');
  });

  test('returns null for a nonexistent task', () => {
    const result = taskService.assignTask('does-not-exist', 'Alex');

    expect(result).toBeNull();
  });
});

describe('completeTask', () => {
  test('sets status to done', () => {
    const created = taskService.create({ title: 'To complete' });

    const completed = taskService.completeTask(created.id);

    expect(completed.status).toBe('done');
  });

  test('sets completedAt to a timestamp', () => {
    const created = taskService.create({ title: 'To complete' });

    const completed = taskService.completeTask(created.id);

    expect(completed.completedAt).not.toBeNull();
    expect(typeof completed.completedAt).toBe('string');
  });

  test('returns null for a nonexistent task', () => {
    const result = taskService.completeTask('does-not-exist');

    expect(result).toBeNull();
  });
});
