const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

beforeEach(() => {
  taskService._reset();
});

describe('GET /tasks', () => {
  test('returns all tasks', async () => {
    taskService.create({ title: 'A' });
    taskService.create({ title: 'B' });

    const res = await request(app).get('/tasks');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  test('returns an empty array when there are no tasks', async () => {
    const res = await request(app).get('/tasks');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /tasks?status=', () => {
  test('filters tasks by status', async () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'done' });

    const res = await request(app).get('/tasks?status=todo');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('todo');
  });
});

describe('GET /tasks?page=&limit=', () => {
  test('returns a paginated slice of tasks', async () => {
    for (let i = 1; i <= 15; i++) {
      taskService.create({ title: `Task ${i}` });
    }

    const res = await request(app).get('/tasks?page=1&limit=10');

    expect(res.status).toBe(200);
    expect(res.body.length).toBeLessThanOrEqual(10);
  });
});

describe('POST /tasks', () => {
  test('creates a task and returns 201', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'New task', priority: 'high' });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('New task');
    expect(res.body.priority).toBe('high');
    expect(res.body.id).toBeDefined();
  });

  test('returns 400 when title is missing', async () => {
    const res = await request(app).post('/tasks').send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('returns 400 when title is an empty string', async () => {
    const res = await request(app).post('/tasks').send({ title: '   ' });

    expect(res.status).toBe(400);
  });

  test('returns 400 for an invalid status', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Bad status', status: 'not_a_status' });

    expect(res.status).toBe(400);
  });

  test('returns 400 for an invalid priority', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Bad priority', priority: 'urgent' });

    expect(res.status).toBe(400);
  });

  test('returns 400 for an invalid dueDate', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Bad due date', dueDate: 'not-a-date' });

    expect(res.status).toBe(400);
  });
});

describe('PUT /tasks/:id', () => {
  test('updates an existing task', async () => {
    const created = taskService.create({ title: 'Original' });

    const res = await request(app)
      .put(`/tasks/${created.id}`)
      .send({ title: 'Updated title' });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Updated title');
  });

  test('returns 404 for a nonexistent task', async () => {
    const res = await request(app)
      .put('/tasks/does-not-exist')
      .send({ title: 'Whatever' });

    expect(res.status).toBe(404);
  });

  test('returns 400 for an invalid update payload', async () => {
    const created = taskService.create({ title: 'Original' });

    const res = await request(app)
      .put(`/tasks/${created.id}`)
      .send({ title: '' });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  test('deletes an existing task and returns 204', async () => {
    const created = taskService.create({ title: 'To delete' });

    const res = await request(app).delete(`/tasks/${created.id}`);

    expect(res.status).toBe(204);
    expect(taskService.findById(created.id)).toBeUndefined();
  });

  test('returns 404 for a nonexistent task', async () => {
    const res = await request(app).delete('/tasks/does-not-exist');

    expect(res.status).toBe(404);
  });
});

describe('PATCH /tasks/:id/complete', () => {
  test('marks an existing task as complete', async () => {
    const created = taskService.create({ title: 'To complete' });

    const res = await request(app).patch(`/tasks/${created.id}/complete`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
    expect(res.body.completedAt).not.toBeNull();
  });

  test('returns 404 for a nonexistent task', async () => {
    const res = await request(app).patch('/tasks/does-not-exist/complete');

    expect(res.status).toBe(404);
  });
});

describe('PATCH /tasks/:id/assign', () => {
  test('assigns a task to a given assignee', async () => {
    const created = taskService.create({ title: 'To assign' });

    const res = await request(app)
      .patch(`/tasks/${created.id}/assign`)
      .send({ assignee: 'Alex' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Alex');
  });

  test('allows reassigning a task that already has an assignee', async () => {
    const created = taskService.create({ title: 'To reassign' });
    await request(app).patch(`/tasks/${created.id}/assign`).send({ assignee: 'Alex' });

    const res = await request(app)
      .patch(`/tasks/${created.id}/assign`)
      .send({ assignee: 'Jordan' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Jordan');
  });

  test('returns 404 for a nonexistent task', async () => {
    const res = await request(app)
      .patch('/tasks/does-not-exist/assign')
      .send({ assignee: 'Alex' });

    expect(res.status).toBe(404);
  });

  test('returns 400 when assignee is missing', async () => {
    const created = taskService.create({ title: 'To assign' });

    const res = await request(app).patch(`/tasks/${created.id}/assign`).send({});

    expect(res.status).toBe(400);
  });

  test('returns 400 when assignee is an empty string', async () => {
    const created = taskService.create({ title: 'To assign' });

    const res = await request(app)
      .patch(`/tasks/${created.id}/assign`)
      .send({ assignee: '   ' });

    expect(res.status).toBe(400);
  });
});

describe('GET /tasks/stats', () => {
  test('returns counts by status and overdue count', async () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'in_progress' });
    taskService.create({
      title: 'C',
      status: 'todo',
      dueDate: '2000-01-01T00:00:00.000Z',
    });

    const res = await request(app).get('/tasks/stats');

    expect(res.status).toBe(200);
    expect(res.body.todo).toBe(2);
    expect(res.body.in_progress).toBe(1);
    expect(res.body.done).toBe(0);
    expect(res.body.overdue).toBe(1);
  });
});
