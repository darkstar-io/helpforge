process.env.JWT_SECRET = 'test-secret-key';

const request = require('supertest');
const { app } = require('../src/server');
const { closeDb } = require('../src/db');

afterEach(() => closeDb());

// ── Helpers ────────────────────────────────────────────────────────────────

async function registerTeam(email = 'admin@example.com', password = 'password123', team_name = 'Test Team') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password, team_name });
  return res;
}

async function loginUser(email = 'admin@example.com', password = 'password123') {
  return request(app).post('/api/auth/login').send({ email, password });
}

// ── Team Registration ──────────────────────────────────────────────────────

describe('POST /api/auth/register', () => {
  it('creates a team and first admin user', async () => {
    const res = await registerTeam();
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('admin');
    expect(res.body.team.name).toBe('Test Team');
    expect(res.body.member.role).toBe('admin');
  });

  it('rejects missing team_name', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.com', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/team_name/);
  });

  it('rejects missing email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ password: 'password123', team_name: 'Acme' });
    expect(res.status).toBe(400);
  });

  it('rejects short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@b.com', password: 'short', team_name: 'Acme' });
    expect(res.status).toBe(400);
  });

  it('rejects duplicate email', async () => {
    await registerTeam();
    const res = await registerTeam();
    expect(res.status).toBe(409);
  });
});

// ── Login ──────────────────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  beforeEach(() => registerTeam());

  it('returns token and user on valid credentials', async () => {
    const res = await loginUser();
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('admin@example.com');
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user.teamId).toBeDefined();
  });

  it('rejects wrong password', async () => {
    const res = await loginUser('admin@example.com', 'wrongpassword');
    expect(res.status).toBe(401);
  });

  it('rejects unknown email', async () => {
    const res = await loginUser('nobody@example.com', 'password123');
    expect(res.status).toBe(401);
  });
});

// ── Logout ─────────────────────────────────────────────────────────────────

describe('POST /api/auth/logout', () => {
  it('invalidates the JWT on logout', async () => {
    await registerTeam();
    const loginRes = await loginUser();
    const token = loginRes.body.token;

    // Logout
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    // Token should be rejected after logout
    const protectedRes = await request(app)
      .get('/api/protected-example')
      .set('Authorization', `Bearer ${token}`);
    expect(protectedRes.status).toBe(401);
  });

  it('requires authentication to logout', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(401);
  });
});

// ── Auth Middleware ────────────────────────────────────────────────────────

describe('Auth middleware', () => {
  it('attaches user and team to request', async () => {
    await registerTeam();
    const { body: { token } } = await loginUser();

    const res = await request(app)
      .get('/api/protected-example')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user.teamId).toBeDefined();
  });

  it('rejects missing token', async () => {
    const res = await request(app).get('/api/protected-example');
    expect(res.status).toBe(401);
  });

  it('rejects invalid token', async () => {
    const res = await request(app)
      .get('/api/protected-example')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(401);
  });
});

// ── Team Member Management ─────────────────────────────────────────────────

describe('POST /api/auth/teams/:teamId/members', () => {
  let adminToken, teamId;

  beforeEach(async () => {
    const res = await registerTeam();
    adminToken = res.body.token;
    teamId = res.body.team.id;
  });

  it('admin can add a new user with a specific role', async () => {
    const res = await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'agent@example.com', password: 'password123', role: 'agent' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('agent@example.com');
    expect(res.body.member.role).toBe('agent');
    expect(res.body.member.teamId).toBe(teamId);
  });

  it('admin can add an existing user to their team', async () => {
    // Register second user in a different team first
    await registerTeam('other@example.com', 'password123', 'Other Team');

    const res = await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'other@example.com', role: 'agent' });

    expect(res.status).toBe(201);
    expect(res.body.member.role).toBe('agent');
  });

  it('rejects duplicate team member', async () => {
    await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'dup@example.com', password: 'password123', role: 'agent' });

    const res = await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'dup@example.com', role: 'agent' });

    expect(res.status).toBe(409);
  });

  it('non-admin cannot add team members', async () => {
    // Add agent user
    await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'agent@example.com', password: 'password123', role: 'agent' });

    const agentLogin = await loginUser('agent@example.com', 'password123');
    const agentToken = agentLogin.body.token;

    const res = await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ email: 'newuser@example.com', password: 'password123', role: 'customer' });

    expect(res.status).toBe(403);
  });

  it('returns 404 for unknown team', async () => {
    const res = await request(app)
      .post('/api/auth/teams/nonexistent-id/members')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'x@example.com', password: 'password123', role: 'agent' });
    expect(res.status).toBe(404);
  });
});

// ── Role Middleware ────────────────────────────────────────────────────────

describe('Role middleware', () => {
  let adminToken, agentToken, teamId;

  beforeEach(async () => {
    const res = await registerTeam();
    adminToken = res.body.token;
    teamId = res.body.team.id;

    await request(app)
      .post(`/api/auth/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'agent@example.com', password: 'password123', role: 'agent' });

    const agentRes = await loginUser('agent@example.com', 'password123');
    agentToken = agentRes.body.token;
  });

  it('admin can access admin-only routes', async () => {
    const res = await request(app)
      .get('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  it('agent cannot access admin-only routes', async () => {
    const res = await request(app)
      .get('/api/auth/api-keys')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(res.status).toBe(403);
  });
});

// ── API Keys ───────────────────────────────────────────────────────────────

describe('API key management', () => {
  let adminToken, teamId;

  beforeEach(async () => {
    const res = await registerTeam();
    adminToken = res.body.token;
    teamId = res.body.team.id;
  });

  it('admin can create an API key', async () => {
    const res = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'My Key' });

    expect(res.status).toBe(201);
    expect(res.body.key).toMatch(/^sk_/);
    expect(res.body.api_key.name).toBe('My Key');
    expect(res.body.api_key.key_prefix).toBeDefined();
  });

  it('admin can list API keys', async () => {
    await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Key One' });
    await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Key Two' });

    const res = await request(app)
      .get('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.api_keys).toHaveLength(2);
  });

  it('admin can revoke an API key', async () => {
    const createRes = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Revoke Me' });
    const keyId = createRes.body.api_key.id;

    const revokeRes = await request(app)
      .delete(`/api/auth/api-keys/${keyId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(revokeRes.status).toBe(200);

    // Key should no longer work after revocation
    const rawKey = createRes.body.key;
    const protectedRes = await request(app)
      .get('/api/protected-example')
      .set('x-api-key', rawKey);
    expect(protectedRes.status).toBe(401);
  });

  it('returns 404 when revoking non-existent key', async () => {
    const res = await request(app)
      .delete('/api/auth/api-keys/nonexistent')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('rejects missing name', async () => {
    const res = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });
});

// ── API Key Authentication ─────────────────────────────────────────────────

describe('API key auth', () => {
  let rawKey, adminToken;

  beforeEach(async () => {
    const res = await registerTeam();
    adminToken = res.body.token;

    const keyRes = await request(app)
      .post('/api/auth/api-keys')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Integration Key' });
    rawKey = keyRes.body.key;
  });

  it('API key grants access to protected routes', async () => {
    const res = await request(app)
      .get('/api/protected-example')
      .set('x-api-key', rawKey);
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.teamId).toBeDefined();
  });

  it('invalid API key is rejected', async () => {
    const res = await request(app)
      .get('/api/protected-example')
      .set('x-api-key', 'sk_invalid_key');
    expect(res.status).toBe(401);
  });

  it('API key attaches team to request', async () => {
    const res = await request(app)
      .get('/api/protected-example')
      .set('x-api-key', rawKey);
    expect(res.body.user.teamId).toBeDefined();
    expect(res.body.user.role).toBe('admin');
  });
});
