const request = require('supertest');
const app = require('../src/index');
const { resetDb } = require('../src/db');

beforeEach(() => {
  resetDb();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function registerTeam(teamName = 'Acme', email = 'admin@acme.com', password = 'secret123') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ team_name: teamName, email, password });
  return res.body;
}

// ---------------------------------------------------------------------------
// Team registration
// ---------------------------------------------------------------------------

describe('POST /api/auth/register', () => {
  it('creates a team and admin user, returns JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ team_name: 'Acme', email: 'admin@acme.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('admin');
    expect(res.body.team.name).toBe('Acme');
  });

  it('returns 400 when team_name is missing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'x@x.com', password: 'secret123' });
    expect(res.status).toBe(400);
  });

  it('returns 409 when email is already taken', async () => {
    await registerTeam();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ team_name: 'Other', email: 'admin@acme.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

describe('POST /api/auth/login', () => {
  it('returns token for valid credentials', async () => {
    await registerTeam();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@acme.com', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it('returns 401 for wrong password', async () => {
    await registerTeam();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@acme.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/invite
// ---------------------------------------------------------------------------

describe('POST /api/auth/invite', () => {
  it('admin can invite an agent to their team', async () => {
    const { token } = await registerTeam();

    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'agent@acme.com', password: 'secret123', role: 'agent' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('agent');
    expect(res.body.user.email).toBe('agent@acme.com');
  });

  it('admin can invite a customer to their team', async () => {
    const { token, team } = await registerTeam();

    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'cust@acme.com', password: 'secret123', role: 'customer' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('customer');
    expect(res.body.user.team_id).toBe(team.id);
  });

  it('invited user is placed in the admin team', async () => {
    const { token, team } = await registerTeam();

    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'agent@acme.com', password: 'secret123', role: 'agent' });

    expect(res.body.user.team_id).toBe(team.id);
  });

  it('returns 403 when a non-admin tries to invite', async () => {
    // Register and invite an agent first
    const { token } = await registerTeam();
    await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'agent@acme.com', password: 'secret123', role: 'agent' });

    // Log in as the agent
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'agent@acme.com', password: 'secret123' });
    const agentToken = loginRes.body.token;

    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ email: 'another@acme.com', password: 'secret123', role: 'agent' });

    expect(res.status).toBe(403);
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app)
      .post('/api/auth/invite')
      .send({ email: 'x@x.com', password: 'secret123', role: 'agent' });
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid role', async () => {
    const { token } = await registerTeam();
    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'x@x.com', password: 'secret123', role: 'superuser' });
    expect(res.status).toBe(400);
  });

  it('returns 409 when email already exists', async () => {
    const { token } = await registerTeam();
    await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'dup@acme.com', password: 'secret123', role: 'agent' });

    const res = await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'dup@acme.com', password: 'secret123', role: 'agent' });

    expect(res.status).toBe(409);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/api-keys
// ---------------------------------------------------------------------------

describe('POST /api/auth/api-keys', () => {
  it('generates a new API key for the authenticated user', async () => {
    const { token } = await registerTeam();

    const res = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'CI key' });

    expect(res.status).toBe(201);
    expect(res.body.api_key).toBeDefined();
    expect(res.body.api_key.key).toMatch(/^hf_/);
    expect(res.body.api_key.name).toBe('CI key');
    expect(res.body.api_key.active).toBe(true);
  });

  it('returns 400 when name is missing', async () => {
    const { token } = await registerTeam();
    const res = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app)
      .post('/api/auth/api-keys')
      .send({ name: 'key' });
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/auth/api-keys/:id
// ---------------------------------------------------------------------------

describe('DELETE /api/auth/api-keys/:id', () => {
  it('revokes an API key', async () => {
    const { token } = await registerTeam();

    const createRes = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'to revoke' });

    const keyId = createRes.body.api_key.id;

    const deleteRes = await request(app)
      .delete(`/api/auth/api-keys/${keyId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(204);
  });

  it('returns 404 for a non-existent API key', async () => {
    const { token } = await registerTeam();
    const res = await request(app)
      .delete('/api/auth/api-keys/9999')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('revoked key can no longer authenticate requests', async () => {
    const { token } = await registerTeam();

    const createRes = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'temp' });

    const { id, key } = createRes.body.api_key;

    // Revoke the key
    await request(app)
      .delete(`/api/auth/api-keys/${id}`)
      .set('Authorization', `Bearer ${token}`);

    // Try using the revoked key
    const res = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${key}`);

    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// API key used as Bearer token
// ---------------------------------------------------------------------------

describe('API key Bearer token authentication', () => {
  it('authenticates requests using an API key as Bearer token', async () => {
    const { token } = await registerTeam();

    const keyRes = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'integration' });

    const apiKeyStr = keyRes.body.api_key.key;

    const res = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${apiKeyStr}`);

    expect(res.status).toBe(200);
    expect(res.body.members).toBeDefined();
  });

  it('rejects an invalid API key', async () => {
    const res = await request(app)
      .get('/api/teams/members')
      .set('Authorization', 'Bearer hf_invalidkeyvalue');
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// GET /api/teams/members
// ---------------------------------------------------------------------------

describe('GET /api/teams/members', () => {
  it('returns all members of the current team', async () => {
    const { token } = await registerTeam('Acme', 'admin@acme.com', 'secret123');

    // Invite two members
    await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'agent1@acme.com', password: 'secret123', role: 'agent' });

    await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'cust1@acme.com', password: 'secret123', role: 'customer' });

    const res = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.members).toHaveLength(3); // admin + agent + customer
    const emails = res.body.members.map((m) => m.email);
    expect(emails).toContain('admin@acme.com');
    expect(emails).toContain('agent1@acme.com');
    expect(emails).toContain('cust1@acme.com');
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/teams/members');
    expect(res.status).toBe(401);
  });

  it('does not return members from other teams', async () => {
    const { token: token1 } = await registerTeam('Team1', 'admin1@t1.com', 'secret123');
    const { token: token2 } = await registerTeam('Team2', 'admin2@t2.com', 'secret123');

    await request(app)
      .post('/api/auth/invite')
      .set('Authorization', `Bearer ${token1}`)
      .send({ email: 'member@t1.com', password: 'secret123', role: 'agent' });

    const res = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${token2}`);

    expect(res.status).toBe(200);
    expect(res.body.members).toHaveLength(1); // only team2's admin
    expect(res.body.members[0].email).toBe('admin2@t2.com');
  });
});
