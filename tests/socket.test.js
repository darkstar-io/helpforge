/**
 * Tests for Socket.io real-time functionality and agent presence.
 * Uses jest.isolateModules() so each test suite gets a fresh server instance.
 */
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret-key';

const { io: Client } = require('socket.io-client');
const jwt = require('jsonwebtoken');

let app, server, io, socketService, closeDb;
let port, clientUrl;

function makeToken(user) {
  return jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function connectClient(token) {
  return new Promise((resolve, reject) => {
    const socket = Client(clientUrl, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
    setTimeout(() => reject(new Error('connect timeout')), 3000);
  });
}

function waitForEvent(socket, event, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

beforeAll((done) => {
  jest.isolateModules(() => {
    ({ app, server, io } = require('../src/server'));
    socketService = require('../src/services/socket');
    ({ closeDb } = require('../src/db'));
  });

  server.listen(0, () => {
    port = server.address().port;
    clientUrl = `http://localhost:${port}`;
    done();
  });
}, 10000);

afterAll((done) => {
  socketService.resetPresence();
  closeDb();
  // Close all socket.io connections before closing the http server.
  io.close(() => server.close(done));
}, 10000);

afterEach(() => {
  socketService.resetPresence();
});

describe('Socket.io — server initialization', () => {
  it('accepts WebSocket connections', async () => {
    const socket = await connectClient(null);
    expect(socket.connected).toBe(true);
    socket.disconnect();
  });
});

describe('Socket.io — authentication & room joining', () => {
  it('authenticated user receives presence:list on connect', async () => {
    const token = makeToken({ id: 'user-1', email: 'agent@example.com' });
    const socket = await connectClient(token);

    const list = await waitForEvent(socket, 'presence:list');
    expect(Array.isArray(list)).toBe(true);
    const me = list.find(a => a.agentId === 'user-1');
    expect(me).toBeDefined();
    expect(me.online).toBe(true);

    socket.disconnect();
  });

  it('unauthenticated user connects but does not appear in presence list', async () => {
    const token = makeToken({ id: 'user-2', email: 'auth@example.com' });
    const authSocket = await connectClient(token);
    await waitForEvent(authSocket, 'presence:list');

    const anonSocket = await connectClient(null);
    // Small delay so server processes connection.
    await new Promise(r => setTimeout(r, 100));

    const list = socketService.getPresenceList();
    expect(list.every(a => a.agentId !== null)).toBe(true);

    anonSocket.disconnect();
    authSocket.disconnect();
  });
});

describe('Socket.io — presence broadcasting', () => {
  it('broadcasts presence:update online=true when agent connects', async () => {
    const watcherToken = makeToken({ id: 'watcher', email: 'watcher@example.com' });
    const watcher = await connectClient(watcherToken);
    await waitForEvent(watcher, 'presence:list');

    const agentToken = makeToken({ id: 'agent-a', email: 'agenta@example.com' });
    const presencePromise = waitForEvent(watcher, 'presence:update');
    const agent = await connectClient(agentToken);

    const update = await presencePromise;
    expect(update.agentId).toBe('agent-a');
    expect(update.email).toBe('agenta@example.com');
    expect(update.online).toBe(true);

    agent.disconnect();
    watcher.disconnect();
  });

  it('broadcasts presence:update online=false when agent disconnects', async () => {
    const watcherToken = makeToken({ id: 'watcher2', email: 'watcher2@example.com' });
    const agentToken = makeToken({ id: 'agent-b', email: 'agentb@example.com' });

    const watcher = await connectClient(watcherToken);
    await waitForEvent(watcher, 'presence:list');

    const agent = await connectClient(agentToken);
    await waitForEvent(watcher, 'presence:update'); // agent-b comes online

    const offlinePromise = waitForEvent(watcher, 'presence:update');
    agent.disconnect();

    const update = await offlinePromise;
    expect(update.agentId).toBe('agent-b');
    expect(update.online).toBe(false);

    watcher.disconnect();
  });

  it('does not broadcast offline when agent still has another tab open', async () => {
    const watcherToken = makeToken({ id: 'watcher3', email: 'watcher3@example.com' });
    const agentToken = makeToken({ id: 'agent-c', email: 'agentc@example.com' });

    const watcher = await connectClient(watcherToken);
    await waitForEvent(watcher, 'presence:list');

    const tab1 = await connectClient(agentToken);
    await waitForEvent(watcher, 'presence:update'); // agent-c online

    const tab2 = await connectClient(agentToken);
    await new Promise(r => setTimeout(r, 100)); // settle

    let gotOffline = false;
    watcher.once('presence:update', (data) => {
      if (data.agentId === 'agent-c' && !data.online) gotOffline = true;
    });

    tab1.disconnect();
    await new Promise(r => setTimeout(r, 200));

    expect(gotOffline).toBe(false);

    tab2.disconnect();
    watcher.disconnect();
  });
});

describe('Socket.io — ticket event broadcasting', () => {
  let request;
  beforeAll(() => {
    request = require('supertest');
  });

  it('broadcasts ticket:created when a new todo is POSTed', async () => {
    const token = makeToken({ id: 'user-tc', email: 'tc@example.com' });
    const socket = await connectClient(token);
    await waitForEvent(socket, 'presence:list');

    const createdPromise = waitForEvent(socket, 'ticket:created');

    await request(app)
      .post('/api/todos')
      .send({ title: 'Socket ticket test' });

    const { ticket } = await createdPromise;
    expect(ticket.title).toBe('Socket ticket test');

    socket.disconnect();
  });

  it('broadcasts ticket:updated when a todo is PATCHed', async () => {
    const token = makeToken({ id: 'user-tu', email: 'tu@example.com' });
    const socket = await connectClient(token);
    await waitForEvent(socket, 'presence:list');

    const createRes = await request(app)
      .post('/api/todos')
      .send({ title: 'Update me' });
    const id = createRes.body.todo.id;

    await waitForEvent(socket, 'ticket:created');

    const updatedPromise = waitForEvent(socket, 'ticket:updated');

    await request(app)
      .patch(`/api/todos/${id}`)
      .send({ completed: true });

    const { ticket } = await updatedPromise;
    expect(ticket.id).toBe(id);
    expect(ticket.completed).toBe(1);

    socket.disconnect();
  });

  it('broadcasts ticket:deleted when a todo is DELETEd', async () => {
    const token = makeToken({ id: 'user-td', email: 'td@example.com' });
    const socket = await connectClient(token);
    await waitForEvent(socket, 'presence:list');

    const createRes = await request(app)
      .post('/api/todos')
      .send({ title: 'Delete me socket' });
    const id = createRes.body.todo.id;

    await waitForEvent(socket, 'ticket:created');

    const deletedPromise = waitForEvent(socket, 'ticket:deleted');

    await request(app).delete(`/api/todos/${id}`);

    const payload = await deletedPromise;
    expect(payload.id).toBe(id);

    socket.disconnect();
  });
});

describe('Socket.io — auto-reconnect', () => {
  it('socket.io-client has reconnection enabled by default', () => {
    // Verify the default socket.io-client options include reconnection:true.
    const socket = Client(clientUrl, { transports: ['websocket'] });
    // reconnection defaults to true when not explicitly disabled.
    expect(socket.io.opts.reconnection).not.toBe(false);
    socket.disconnect();
  });
});
