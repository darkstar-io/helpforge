process.env.DB_PATH = ':memory:';

const request = require('supertest');
const { app } = require('../src/server');
const { closeDb } = require('../src/db');

afterAll(() => closeDb());

describe('GET /api/todos', () => {
  it('returns empty array initially', async () => {
    const res = await request(app).get('/api/todos');
    expect(res.status).toBe(200);
    expect(res.body.todos).toEqual([]);
  });
});

describe('POST /api/todos', () => {
  it('creates a todo', async () => {
    const res = await request(app)
      .post('/api/todos')
      .send({ title: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body.todo).toMatchObject({ title: 'Buy milk', completed: 0 });
    expect(res.body.todo.id).toBeDefined();
  });

  it('rejects missing title', async () => {
    const res = await request(app).post('/api/todos').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('rejects empty title', async () => {
    const res = await request(app).post('/api/todos').send({ title: '   ' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/todos/:id', () => {
  let id;
  beforeAll(async () => {
    const res = await request(app).post('/api/todos').send({ title: 'Read book' });
    id = res.body.todo.id;
  });

  it('returns the todo', async () => {
    const res = await request(app).get(`/api/todos/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.todo.title).toBe('Read book');
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).get('/api/todos/99999');
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/todos/:id', () => {
  let id;
  beforeAll(async () => {
    const res = await request(app).post('/api/todos').send({ title: 'Walk dog' });
    id = res.body.todo.id;
  });

  it('updates title', async () => {
    const res = await request(app)
      .patch(`/api/todos/${id}`)
      .send({ title: 'Walk the dog' });
    expect(res.status).toBe(200);
    expect(res.body.todo.title).toBe('Walk the dog');
  });

  it('marks as completed', async () => {
    const res = await request(app)
      .patch(`/api/todos/${id}`)
      .send({ completed: true });
    expect(res.status).toBe(200);
    expect(res.body.todo.completed).toBe(1);
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).patch('/api/todos/99999').send({ title: 'X' });
    expect(res.status).toBe(404);
  });

  it('rejects invalid completed value', async () => {
    const res = await request(app)
      .patch(`/api/todos/${id}`)
      .send({ completed: 'yes' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/todos/:id', () => {
  let id;
  beforeAll(async () => {
    const res = await request(app).post('/api/todos').send({ title: 'Delete me' });
    id = res.body.todo.id;
  });

  it('deletes the todo', async () => {
    const res = await request(app).delete(`/api/todos/${id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 after deletion', async () => {
    const res = await request(app).delete(`/api/todos/${id}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /api/todos?completed filter', () => {
  beforeAll(async () => {
    await request(app).post('/api/todos').send({ title: 'Active task' });
    const res = await request(app).post('/api/todos').send({ title: 'Done task' });
    await request(app)
      .patch(`/api/todos/${res.body.todo.id}`)
      .send({ completed: true });
  });

  it('filters completed todos', async () => {
    const res = await request(app).get('/api/todos?completed=true');
    expect(res.status).toBe(200);
    expect(res.body.todos.every(t => t.completed === 1)).toBe(true);
  });

  it('filters active todos', async () => {
    const res = await request(app).get('/api/todos?completed=false');
    expect(res.status).toBe(200);
    expect(res.body.todos.every(t => t.completed === 0)).toBe(true);
  });

  it('rejects invalid completed param', async () => {
    const res = await request(app).get('/api/todos?completed=maybe');
    expect(res.status).toBe(400);
  });
});
