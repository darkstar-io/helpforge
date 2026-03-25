const { getStore, resetStore } = require('../src/db/store');
const repos = require('../src/repositories');
const { seed } = require('../src/db/seed');

beforeEach(() => resetStore());

// ── helpers ────────────────────────────────────────────────────────────────
function makeTeam(overrides = {}) {
  return repos.teams.create({ name: 'Test Team', slug: 'test-team', ...overrides });
}

function makeUser(teamId, overrides = {}) {
  return repos.users.create({ teamId, name: 'Agent', email: `agent-${Date.now()}@test.com`, role: 'agent', ...overrides });
}

// ══════════════════════════════════════════════════════════════════════════
// Team repository
// ══════════════════════════════════════════════════════════════════════════
describe('Team repository', () => {
  test('create returns a team with a uuid id', () => {
    const team = makeTeam();
    expect(team.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(team.name).toBe('Test Team');
    expect(team.slug).toBe('test-team');
    expect(team.createdAt).toBeDefined();
    expect(team.updatedAt).toBeDefined();
  });

  test('findById returns the team', () => {
    const team = makeTeam();
    expect(repos.teams.findById(team.id)).toMatchObject({ id: team.id });
  });

  test('findById returns null for unknown id', () => {
    expect(repos.teams.findById('no-such-id')).toBeNull();
  });

  test('findAll returns all teams', () => {
    makeTeam({ name: 'A', slug: 'a' });
    makeTeam({ name: 'B', slug: 'b' });
    expect(repos.teams.findAll()).toHaveLength(2);
  });

  test('update changes allowed fields', () => {
    const team = makeTeam();
    const updated = repos.teams.update(team.id, { name: 'Updated' });
    expect(updated.name).toBe('Updated');
    expect(updated.slug).toBe('test-team');
  });

  test('update returns null for unknown id', () => {
    expect(repos.teams.update('no-such-id', { name: 'x' })).toBeNull();
  });

  test('remove deletes the team and returns true', () => {
    const team = makeTeam();
    expect(repos.teams.remove(team.id)).toBe(true);
    expect(repos.teams.findById(team.id)).toBeNull();
  });

  test('remove returns false for unknown id', () => {
    expect(repos.teams.remove('no-such-id')).toBe(false);
  });

  test('store uses Maps with UUID keys', () => {
    const team = makeTeam();
    expect(getStore().teams).toBeInstanceOf(Map);
    expect(getStore().teams.has(team.id)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// User repository
// ══════════════════════════════════════════════════════════════════════════
describe('User repository', () => {
  let teamId;

  beforeEach(() => {
    teamId = makeTeam().id;
  });

  test('create returns a user with uuid id and teamId', () => {
    const user = makeUser(teamId);
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(user.teamId).toBe(teamId);
    expect(user.role).toBe('agent');
  });

  test('findById scoped to correct teamId', () => {
    const user = makeUser(teamId);
    expect(repos.users.findById(user.id, teamId)).toMatchObject({ id: user.id });
  });

  test('findById returns null for wrong teamId', () => {
    const user = makeUser(teamId);
    const other = makeTeam({ name: 'Other', slug: 'other' });
    expect(repos.users.findById(user.id, other.id)).toBeNull();
  });

  test('findAll returns only users for the given teamId', () => {
    makeUser(teamId);
    makeUser(teamId);
    const other = makeTeam({ name: 'Other', slug: 'other' });
    makeUser(other.id);
    expect(repos.users.findAll(teamId)).toHaveLength(2);
  });

  test('update patches fields and returns updated record', () => {
    const user = makeUser(teamId);
    const updated = repos.users.update(user.id, teamId, { name: 'New Name' });
    expect(updated.name).toBe('New Name');
  });

  test('update returns null for wrong teamId', () => {
    const user = makeUser(teamId);
    const other = makeTeam({ name: 'Other', slug: 'other' });
    expect(repos.users.update(user.id, other.id, { name: 'x' })).toBeNull();
  });

  test('remove deletes user scoped by teamId', () => {
    const user = makeUser(teamId);
    expect(repos.users.remove(user.id, teamId)).toBe(true);
    expect(repos.users.findById(user.id, teamId)).toBeNull();
  });

  test('remove returns false for wrong teamId', () => {
    const user = makeUser(teamId);
    const other = makeTeam({ name: 'Other', slug: 'other' });
    expect(repos.users.remove(user.id, other.id)).toBe(false);
  });

  test('findByEmail returns user for correct team', () => {
    const user = repos.users.create({ teamId, name: 'Z', email: 'z@test.com', role: 'agent' });
    expect(repos.users.findByEmail('z@test.com', teamId)).toMatchObject({ id: user.id });
  });

  test('findByEmail returns null for wrong team', () => {
    repos.users.create({ teamId, name: 'Z', email: 'z@test.com', role: 'agent' });
    const other = makeTeam({ name: 'Other', slug: 'other' });
    expect(repos.users.findByEmail('z@test.com', other.id)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Ticket repository
// ══════════════════════════════════════════════════════════════════════════
describe('Ticket repository', () => {
  let teamId;

  beforeEach(() => {
    teamId = makeTeam().id;
  });

  test('create sets defaults for status and priority', () => {
    const t = repos.tickets.create({ teamId, subject: 'Test ticket' });
    expect(t.status).toBe('open');
    expect(t.priority).toBe('normal');
    expect(t.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('findById is scoped by teamId', () => {
    const t = repos.tickets.create({ teamId, subject: 'S' });
    const other = makeTeam({ name: 'Other', slug: 'other' });
    expect(repos.tickets.findById(t.id, teamId)).not.toBeNull();
    expect(repos.tickets.findById(t.id, other.id)).toBeNull();
  });

  test('findAll returns only tickets for the given teamId', () => {
    repos.tickets.create({ teamId, subject: 'T1' });
    repos.tickets.create({ teamId, subject: 'T2' });
    const other = makeTeam({ name: 'Other', slug: 'other' });
    repos.tickets.create({ teamId: other.id, subject: 'T3' });
    expect(repos.tickets.findAll(teamId)).toHaveLength(2);
  });

  test('update changes subject and status', () => {
    const t = repos.tickets.create({ teamId, subject: 'Old' });
    const updated = repos.tickets.update(t.id, teamId, { subject: 'New', status: 'resolved' });
    expect(updated.subject).toBe('New');
    expect(updated.status).toBe('resolved');
  });

  test('remove deletes ticket', () => {
    const t = repos.tickets.create({ teamId, subject: 'Delete me' });
    expect(repos.tickets.remove(t.id, teamId)).toBe(true);
    expect(repos.tickets.findById(t.id, teamId)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Message repository
// ══════════════════════════════════════════════════════════════════════════
describe('Message repository', () => {
  let teamId, ticketId;

  beforeEach(() => {
    teamId = makeTeam().id;
    ticketId = repos.tickets.create({ teamId, subject: 'S' }).id;
  });

  test('create persists a message', () => {
    const msg = repos.messages.create({ teamId, ticketId, authorId: 'u1', body: 'Hello' });
    expect(msg.body).toBe('Hello');
    expect(msg.ticketId).toBe(ticketId);
  });

  test('findByTicket returns messages for a ticket scoped by teamId', () => {
    repos.messages.create({ teamId, ticketId, authorId: 'u1', body: 'A' });
    repos.messages.create({ teamId, ticketId, authorId: 'u1', body: 'B' });
    const other = repos.tickets.create({ teamId, subject: 'Other' });
    repos.messages.create({ teamId, ticketId: other.id, authorId: 'u1', body: 'C' });
    expect(repos.messages.findByTicket(ticketId, teamId)).toHaveLength(2);
  });

  test('update changes body', () => {
    const msg = repos.messages.create({ teamId, ticketId, authorId: 'u1', body: 'Old' });
    const updated = repos.messages.update(msg.id, teamId, { body: 'Edited' });
    expect(updated.body).toBe('Edited');
  });

  test('remove deletes message', () => {
    const msg = repos.messages.create({ teamId, ticketId, authorId: 'u1', body: 'x' });
    expect(repos.messages.remove(msg.id, teamId)).toBe(true);
    expect(repos.messages.findById(msg.id, teamId)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Attachment repository
// ══════════════════════════════════════════════════════════════════════════
describe('Attachment repository', () => {
  let teamId;

  beforeEach(() => {
    teamId = makeTeam().id;
  });

  test('create persists attachment', () => {
    const a = repos.attachments.create({ teamId, filename: 'a.pdf', url: 'http://x', size: 100, mimeType: 'application/pdf' });
    expect(a.filename).toBe('a.pdf');
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('findById scoped by teamId', () => {
    const a = repos.attachments.create({ teamId, filename: 'f', url: 'u' });
    const other = makeTeam({ name: 'O', slug: 'o' });
    expect(repos.attachments.findById(a.id, teamId)).not.toBeNull();
    expect(repos.attachments.findById(a.id, other.id)).toBeNull();
  });

  test('update is a no-op and returns existing record', () => {
    const a = repos.attachments.create({ teamId, filename: 'f', url: 'u' });
    const result = repos.attachments.update(a.id, teamId, { filename: 'changed' });
    expect(result.filename).toBe('f');
  });

  test('remove deletes attachment', () => {
    const a = repos.attachments.create({ teamId, filename: 'f', url: 'u' });
    expect(repos.attachments.remove(a.id, teamId)).toBe(true);
    expect(repos.attachments.findById(a.id, teamId)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Article repository
// ══════════════════════════════════════════════════════════════════════════
describe('Article repository', () => {
  let teamId;

  beforeEach(() => {
    teamId = makeTeam().id;
  });

  test('create defaults status to draft', () => {
    const a = repos.articles.create({ teamId, title: 'T', slug: 's' });
    expect(a.status).toBe('draft');
  });

  test('findAll scoped by teamId', () => {
    repos.articles.create({ teamId, title: 'A', slug: 'a' });
    const other = makeTeam({ name: 'O', slug: 'o' });
    repos.articles.create({ teamId: other.id, title: 'B', slug: 'b' });
    expect(repos.articles.findAll(teamId)).toHaveLength(1);
  });

  test('update publishes an article', () => {
    const a = repos.articles.create({ teamId, title: 'T', slug: 's' });
    const updated = repos.articles.update(a.id, teamId, { status: 'published' });
    expect(updated.status).toBe('published');
  });

  test('remove deletes article', () => {
    const a = repos.articles.create({ teamId, title: 'T', slug: 's' });
    expect(repos.articles.remove(a.id, teamId)).toBe(true);
    expect(repos.articles.findById(a.id, teamId)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Notification repository
// ══════════════════════════════════════════════════════════════════════════
describe('Notification repository', () => {
  let teamId, userId;

  beforeEach(() => {
    teamId = makeTeam().id;
    userId = makeUser(teamId).id;
  });

  test('create defaults read to false', () => {
    const n = repos.notifications.create({ teamId, userId, type: 'mention', title: 'Hi', body: 'B' });
    expect(n.read).toBe(false);
    expect(n.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('update marks notification as read', () => {
    const n = repos.notifications.create({ teamId, userId, type: 'mention', title: 'Hi', body: 'B' });
    const updated = repos.notifications.update(n.id, teamId, { read: true });
    expect(updated.read).toBe(true);
  });

  test('findAll scoped by teamId', () => {
    repos.notifications.create({ teamId, userId, type: 'x', title: 'T', body: 'B' });
    const other = makeTeam({ name: 'O', slug: 'o' });
    repos.notifications.create({ teamId: other.id, userId, type: 'x', title: 'T', body: 'B' });
    expect(repos.notifications.findAll(teamId)).toHaveLength(1);
  });

  test('remove deletes notification', () => {
    const n = repos.notifications.create({ teamId, userId, type: 'x', title: 'T', body: 'B' });
    expect(repos.notifications.remove(n.id, teamId)).toBe(true);
    expect(repos.notifications.findById(n.id, teamId)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// CannedResponse repository
// ══════════════════════════════════════════════════════════════════════════
describe('CannedResponse repository', () => {
  let teamId;

  beforeEach(() => {
    teamId = makeTeam().id;
  });

  test('create persists a canned response', () => {
    const c = repos.cannedResponses.create({ teamId, title: 'Greet', body: 'Hello!', shortcut: 'hi' });
    expect(c.shortcut).toBe('hi');
    expect(c.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('findAll scoped by teamId', () => {
    repos.cannedResponses.create({ teamId, title: 'A', body: 'a', shortcut: 'a' });
    repos.cannedResponses.create({ teamId, title: 'B', body: 'b', shortcut: 'b' });
    const other = makeTeam({ name: 'O', slug: 'o' });
    repos.cannedResponses.create({ teamId: other.id, title: 'C', body: 'c', shortcut: 'c' });
    expect(repos.cannedResponses.findAll(teamId)).toHaveLength(2);
  });

  test('update changes body and shortcut', () => {
    const c = repos.cannedResponses.create({ teamId, title: 'T', body: 'Old', shortcut: 'old' });
    const updated = repos.cannedResponses.update(c.id, teamId, { body: 'New', shortcut: 'new' });
    expect(updated.body).toBe('New');
    expect(updated.shortcut).toBe('new');
  });

  test('remove deletes canned response', () => {
    const c = repos.cannedResponses.create({ teamId, title: 'T', body: 'B', shortcut: 's' });
    expect(repos.cannedResponses.remove(c.id, teamId)).toBe(true);
    expect(repos.cannedResponses.findById(c.id, teamId)).toBeNull();
  });

  test('findById returns null for wrong teamId', () => {
    const c = repos.cannedResponses.create({ teamId, title: 'T', body: 'B', shortcut: 's' });
    const other = makeTeam({ name: 'O', slug: 'o' });
    expect(repos.cannedResponses.findById(c.id, other.id)).toBeNull();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Seed utility
// ══════════════════════════════════════════════════════════════════════════
describe('Seed utility', () => {
  test('seed populates all entity maps', () => {
    const result = seed({ force: true });

    expect(result.teamId).toMatch(/^[0-9a-f-]{36}$/);
    expect(getStore().teams.size).toBe(1);
    expect(getStore().users.size).toBe(2);
    expect(getStore().tickets.size).toBe(2);
    expect(getStore().messages.size).toBe(2);
    expect(getStore().attachments.size).toBe(1);
    expect(getStore().articles.size).toBe(2);
    expect(getStore().notifications.size).toBe(1);
    expect(getStore().cannedResponses.size).toBe(2);
  });

  test('seeded data passes teamId scope checks', () => {
    const { teamId } = seed({ force: true });
    expect(repos.tickets.findAll(teamId)).toHaveLength(2);
    expect(repos.articles.findAll(teamId)).toHaveLength(2);
    expect(repos.cannedResponses.findAll(teamId)).toHaveLength(2);
  });
});
