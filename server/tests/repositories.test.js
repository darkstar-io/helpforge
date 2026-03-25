const { resetDb } = require('../src/db');
const { teams, users, tickets, messages, apiKeys } = require('../src/repositories');

beforeEach(() => {
  resetDb();
});

// ---------------------------------------------------------------------------
// Store singleton
// ---------------------------------------------------------------------------

describe('store singleton', () => {
  it('shares state across repository instances', () => {
    const t = teams.create({ name: 'Acme' });
    expect(teams.findById(t.id)).not.toBeNull();
  });

  it('resetDb clears all collections', () => {
    teams.create({ name: 'Acme' });
    users.create({ email: 'a@b.com', teamId: 'x', role: 'admin' });
    resetDb();
    expect(teams.findMany()).toHaveLength(0);
    expect(users.findMany()).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// UUID IDs
// ---------------------------------------------------------------------------

describe('UUID generation', () => {
  it('assigns a UUID to every created entity', () => {
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const team = teams.create({ name: 'Test' });
    expect(team.id).toMatch(uuidPattern);
  });

  it('each entity gets a unique ID', () => {
    const a = teams.create({ name: 'A' });
    const b = teams.create({ name: 'B' });
    expect(a.id).not.toBe(b.id);
  });
});

// ---------------------------------------------------------------------------
// Timestamps
// ---------------------------------------------------------------------------

describe('automatic timestamps', () => {
  it('sets createdAt and updatedAt on create', () => {
    const before = new Date().toISOString();
    const team = teams.create({ name: 'TS' });
    const after = new Date().toISOString();
    expect(team.createdAt >= before).toBe(true);
    expect(team.createdAt <= after).toBe(true);
    expect(team.updatedAt).toBe(team.createdAt);
  });

  it('updates updatedAt but not createdAt on update', () => {
    const team = teams.create({ name: 'TS' });
    const updated = teams.update(team.id, { name: 'Updated' });
    expect(updated.createdAt).toBe(team.createdAt);
    expect(updated.updatedAt >= team.updatedAt).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// TeamRepository
// ---------------------------------------------------------------------------

describe('TeamRepository', () => {
  it('creates and retrieves a team', () => {
    const team = teams.create({ name: 'Acme', slug: 'acme' });
    expect(teams.findById(team.id)).toMatchObject({ name: 'Acme', slug: 'acme' });
  });

  it('returns null for unknown id', () => {
    expect(teams.findById('does-not-exist')).toBeNull();
  });

  it('findMany returns all teams without filters', () => {
    teams.create({ name: 'A' });
    teams.create({ name: 'B' });
    expect(teams.findMany()).toHaveLength(2);
  });

  it('findMany filters by arbitrary field', () => {
    teams.create({ name: 'A', plan: 'free' });
    teams.create({ name: 'B', plan: 'pro' });
    expect(teams.findMany({ plan: 'free' })).toHaveLength(1);
    expect(teams.findMany({ plan: 'free' })[0].name).toBe('A');
  });

  it('findBySlug returns matching team', () => {
    teams.create({ name: 'Acme', slug: 'acme' });
    expect(teams.findBySlug('acme')).toMatchObject({ name: 'Acme' });
    expect(teams.findBySlug('unknown')).toBeNull();
  });

  it('update patches fields and returns updated entity', () => {
    const team = teams.create({ name: 'Old' });
    const updated = teams.update(team.id, { name: 'New' });
    expect(updated.name).toBe('New');
    expect(teams.findById(team.id).name).toBe('New');
  });

  it('update returns null for unknown id', () => {
    expect(teams.update('ghost', { name: 'X' })).toBeNull();
  });

  it('delete removes the entity', () => {
    const team = teams.create({ name: 'Gone' });
    expect(teams.delete(team.id)).toBe(true);
    expect(teams.findById(team.id)).toBeNull();
  });

  it('delete returns false for unknown id', () => {
    expect(teams.delete('ghost')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// UserRepository – teamId scoping
// ---------------------------------------------------------------------------

describe('UserRepository', () => {
  it('creates a user with a UUID id', () => {
    const user = users.create({ email: 'a@b.com', teamId: 'team-1', role: 'admin' });
    expect(user.id).toBeDefined();
    expect(user.email).toBe('a@b.com');
  });

  it('findByTeam returns only users in that team', () => {
    users.create({ email: 'a@t1.com', teamId: 'team-1', role: 'admin' });
    users.create({ email: 'b@t1.com', teamId: 'team-1', role: 'agent' });
    users.create({ email: 'c@t2.com', teamId: 'team-2', role: 'admin' });

    const t1Users = users.findByTeam('team-1');
    expect(t1Users).toHaveLength(2);
    expect(t1Users.map((u) => u.email)).toContain('a@t1.com');
    expect(t1Users.map((u) => u.email)).not.toContain('c@t2.com');
  });

  it('findByTeam with extraFilters narrows results', () => {
    users.create({ email: 'admin@t1.com', teamId: 'team-1', role: 'admin' });
    users.create({ email: 'agent@t1.com', teamId: 'team-1', role: 'agent' });

    const admins = users.findByTeam('team-1', { role: 'admin' });
    expect(admins).toHaveLength(1);
    expect(admins[0].email).toBe('admin@t1.com');
  });

  it('findByEmail is case-insensitive', () => {
    users.create({ email: 'User@Example.com', teamId: 't1', role: 'admin' });
    expect(users.findByEmail('user@example.com')).not.toBeNull();
    expect(users.findByEmail('USER@EXAMPLE.COM')).not.toBeNull();
    expect(users.findByEmail('nobody@example.com')).toBeNull();
  });

  it('findMany with teamId filter scopes query', () => {
    users.create({ email: 'x@t1.com', teamId: 'team-1', role: 'admin' });
    users.create({ email: 'y@t2.com', teamId: 'team-2', role: 'admin' });
    expect(users.findMany({ teamId: 'team-1' })).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// TicketRepository – teamId scoping
// ---------------------------------------------------------------------------

describe('TicketRepository', () => {
  it('creates a ticket', () => {
    const ticket = tickets.create({ subject: 'Help!', teamId: 'team-1', status: 'open' });
    expect(ticket.id).toBeDefined();
    expect(ticket.subject).toBe('Help!');
  });

  it('findByTeam returns only tickets in that team', () => {
    tickets.create({ subject: 'T1', teamId: 'team-1', status: 'open' });
    tickets.create({ subject: 'T2', teamId: 'team-1', status: 'closed' });
    tickets.create({ subject: 'T3', teamId: 'team-2', status: 'open' });

    expect(tickets.findByTeam('team-1')).toHaveLength(2);
    expect(tickets.findByTeam('team-2')).toHaveLength(1);
  });

  it('findMany with teamId+status filters', () => {
    tickets.create({ subject: 'A', teamId: 'team-1', status: 'open' });
    tickets.create({ subject: 'B', teamId: 'team-1', status: 'closed' });
    const open = tickets.findMany({ teamId: 'team-1', status: 'open' });
    expect(open).toHaveLength(1);
    expect(open[0].subject).toBe('A');
  });

  it('update changes ticket fields', () => {
    const ticket = tickets.create({ subject: 'Old', teamId: 't1', status: 'open' });
    const updated = tickets.update(ticket.id, { status: 'closed' });
    expect(updated.status).toBe('closed');
    expect(updated.subject).toBe('Old');
  });

  it('delete removes the ticket', () => {
    const ticket = tickets.create({ subject: 'Del', teamId: 't1', status: 'open' });
    expect(tickets.delete(ticket.id)).toBe(true);
    expect(tickets.findById(ticket.id)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// MessageRepository – teamId scoping
// ---------------------------------------------------------------------------

describe('MessageRepository', () => {
  it('creates a message', () => {
    const msg = messages.create({ body: 'Hello', teamId: 'team-1', ticketId: 'tick-1' });
    expect(msg.id).toBeDefined();
    expect(msg.body).toBe('Hello');
  });

  it('findByTeam returns only messages for that team', () => {
    messages.create({ body: 'A', teamId: 'team-1', ticketId: 'tick-1' });
    messages.create({ body: 'B', teamId: 'team-2', ticketId: 'tick-2' });

    expect(messages.findByTeam('team-1')).toHaveLength(1);
    expect(messages.findByTeam('team-1')[0].body).toBe('A');
  });

  it('findByTicket scopes to both team and ticket', () => {
    messages.create({ body: 'M1', teamId: 'team-1', ticketId: 'tick-1' });
    messages.create({ body: 'M2', teamId: 'team-1', ticketId: 'tick-2' });
    messages.create({ body: 'M3', teamId: 'team-2', ticketId: 'tick-1' });

    const result = messages.findByTicket('team-1', 'tick-1');
    expect(result).toHaveLength(1);
    expect(result[0].body).toBe('M1');
  });

  it('findMany with teamId filter scopes query', () => {
    messages.create({ body: 'X', teamId: 'team-1', ticketId: 't1' });
    messages.create({ body: 'Y', teamId: 'team-2', ticketId: 't2' });
    expect(messages.findMany({ teamId: 'team-1' })).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// ApiKeyRepository
// ---------------------------------------------------------------------------

describe('ApiKeyRepository', () => {
  it('creates an API key with hf_ prefix', () => {
    const key = apiKeys.create({ name: 'CI', userId: 'user-1', teamId: 'team-1' });
    expect(key.id).toBeDefined();
    expect(key.key).toMatch(/^hf_[0-9a-f]{48}$/);
    expect(key.active).toBe(true);
  });

  it('each API key string is unique', () => {
    const a = apiKeys.create({ name: 'A', userId: 'u1', teamId: 't1' });
    const b = apiKeys.create({ name: 'B', userId: 'u1', teamId: 't1' });
    expect(a.key).not.toBe(b.key);
  });

  it('findByKey returns active key', () => {
    const key = apiKeys.create({ name: 'K', userId: 'u1', teamId: 't1' });
    expect(apiKeys.findByKey(key.key)).toMatchObject({ name: 'K' });
  });

  it('findByKey returns null after revoke', () => {
    const key = apiKeys.create({ name: 'K', userId: 'u1', teamId: 't1' });
    apiKeys.revoke(key.id);
    expect(apiKeys.findByKey(key.key)).toBeNull();
  });

  it('findByUser returns keys for the right user', () => {
    apiKeys.create({ name: 'A', userId: 'u1', teamId: 't1' });
    apiKeys.create({ name: 'B', userId: 'u1', teamId: 't1' });
    apiKeys.create({ name: 'C', userId: 'u2', teamId: 't1' });

    expect(apiKeys.findByUser('u1')).toHaveLength(2);
    expect(apiKeys.findByUser('u2')).toHaveLength(1);
  });

  it('revoke deactivates the key', () => {
    const key = apiKeys.create({ name: 'R', userId: 'u1', teamId: 't1' });
    const revoked = apiKeys.revoke(key.id);
    expect(revoked.active).toBe(false);
    expect(apiKeys.findById(key.id).active).toBe(false);
  });

  it('revoke returns null for unknown id', () => {
    expect(apiKeys.revoke('ghost')).toBeNull();
  });

  it('delete removes the key', () => {
    const key = apiKeys.create({ name: 'D', userId: 'u1', teamId: 't1' });
    expect(apiKeys.delete(key.id)).toBe(true);
    expect(apiKeys.findById(key.id)).toBeNull();
  });
});
