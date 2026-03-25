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

async function inviteUser(adminToken, email, role, password = 'secret123') {
  const res = await request(app)
    .post('/api/auth/invite')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ email, password, role });
  return res.body;
}

async function loginUser(email, password = 'secret123') {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  return res.body;
}

async function createTicket(token, data = {}) {
  const res = await request(app)
    .post('/api/tickets')
    .set('Authorization', `Bearer ${token}`)
    .send({ subject: 'Test ticket', ...data });
  return res;
}

// ---------------------------------------------------------------------------
// POST /api/tickets — creation
// ---------------------------------------------------------------------------

describe('POST /api/tickets', () => {
  it('customer can create a ticket with subject, description, priority, and tags', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token } = await loginUser('cust@acme.com');

    const res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subject: 'Cannot log in',
        description: 'Getting invalid credentials error',
        priority: 'high',
        tags: ['login', 'auth'],
      });

    expect(res.status).toBe(201);
    expect(res.body.ticket.subject).toBe('Cannot log in');
    expect(res.body.ticket.description).toBe('Getting invalid credentials error');
    expect(res.body.ticket.priority).toBe('high');
    expect(res.body.ticket.tags).toEqual(['login', 'auth']);
    expect(res.body.ticket.status).toBe('open');
    expect(res.body.ticket.id).toBeDefined();
  });

  it('uses medium priority and empty tags when not specified', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token } = await loginUser('cust@acme.com');

    const res = await createTicket(token);

    expect(res.status).toBe(201);
    expect(res.body.ticket.priority).toBe('medium');
    expect(res.body.ticket.tags).toEqual([]);
  });

  it('agents can also create tickets', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    const { token } = await loginUser('agent@acme.com');

    const res = await createTicket(token);
    expect(res.status).toBe(201);
  });

  it('returns 400 when subject is missing', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token } = await loginUser('cust@acme.com');

    const res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'No subject' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/subject/i);
  });

  it('returns 400 for invalid priority', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token } = await loginUser('cust@acme.com');

    const res = await createTicket(token, { priority: 'critical' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when tags is not an array', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token } = await loginUser('cust@acme.com');

    const res = await createTicket(token, { tags: 'billing' });
    expect(res.status).toBe(400);
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app)
      .post('/api/tickets')
      .send({ subject: 'Test' });
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// GET /api/tickets — listing with role-based visibility
// ---------------------------------------------------------------------------

describe('GET /api/tickets', () => {
  it('admins can see all tickets in their team', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust1@acme.com', 'customer');
    await inviteUser(adminToken, 'cust2@acme.com', 'customer');
    const { token: t1 } = await loginUser('cust1@acme.com');
    const { token: t2 } = await loginUser('cust2@acme.com');

    await createTicket(t1, { subject: 'Ticket from cust1' });
    await createTicket(t2, { subject: 'Ticket from cust2' });

    const res = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.tickets).toHaveLength(2);
  });

  it('agents can see all tickets in their team', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token: agentToken } = await loginUser('agent@acme.com');
    const { token: custToken } = await loginUser('cust@acme.com');

    await createTicket(custToken, { subject: 'Customer ticket' });
    await createTicket(agentToken, { subject: 'Agent ticket' });

    const res = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${agentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.tickets).toHaveLength(2);
  });

  it('customers see only their own tickets', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust1@acme.com', 'customer');
    await inviteUser(adminToken, 'cust2@acme.com', 'customer');
    const { token: t1 } = await loginUser('cust1@acme.com');
    const { token: t2 } = await loginUser('cust2@acme.com');

    await createTicket(t1, { subject: 'My ticket' });
    await createTicket(t2, { subject: 'Other ticket' });

    const res = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${t1}`);

    expect(res.status).toBe(200);
    expect(res.body.tickets).toHaveLength(1);
    expect(res.body.tickets[0].subject).toBe('My ticket');
  });

  it('tickets are scoped to team — other team tickets are not visible', async () => {
    const { token: adminT1 } = await registerTeam('Team1', 'admin1@t1.com', 'secret123');
    const { token: adminT2 } = await registerTeam('Team2', 'admin2@t2.com', 'secret123');

    await createTicket(adminT1, { subject: 'Team 1 ticket' });
    await createTicket(adminT2, { subject: 'Team 2 ticket' });

    const res = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${adminT1}`);

    expect(res.status).toBe(200);
    expect(res.body.tickets).toHaveLength(1);
    expect(res.body.tickets[0].subject).toBe('Team 1 ticket');
  });

  it('supports filtering by status', async () => {
    const { token: adminToken } = await registerTeam();
    await createTicket(adminToken, { subject: 'Open ticket' });

    const res = await request(app)
      .get('/api/tickets?status=open')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.tickets.every((t) => t.status === 'open')).toBe(true);
  });

  it('returns 400 for invalid status filter', async () => {
    const { token: adminToken } = await registerTeam();

    const res = await request(app)
      .get('/api/tickets?status=invalid')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/tickets');
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// GET /api/tickets/:id
// ---------------------------------------------------------------------------

describe('GET /api/tickets/:id', () => {
  it('returns ticket and its messages', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken, { subject: 'Detail test' });
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ticket.id).toBe(ticketId);
    expect(Array.isArray(res.body.messages)).toBe(true);
  });

  it('returns 404 for non-existent ticket', async () => {
    const { token: adminToken } = await registerTeam();

    const res = await request(app)
      .get('/api/tickets/non-existent-id')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });

  it('returns 403 when customer tries to access another customer ticket', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust1@acme.com', 'customer');
    await inviteUser(adminToken, 'cust2@acme.com', 'customer');
    const { token: t1 } = await loginUser('cust1@acme.com');
    const { token: t2 } = await loginUser('cust2@acme.com');

    const ticketRes = await createTicket(t1, { subject: 'Private ticket' });
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${t2}`);

    expect(res.status).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/tickets/:id — status transitions
// ---------------------------------------------------------------------------

describe('PATCH /api/tickets/:id — status transitions', () => {
  it('valid transition open → pending is accepted', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'pending' });

    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('pending');
  });

  it('valid transition pending → resolved is accepted', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'pending' });

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });

    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('resolved');
  });

  it('valid transition resolved → closed is accepted', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'pending' });
    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'resolved' });

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });

    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('closed');
  });

  it('invalid transition open → closed is rejected with descriptive error', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/open/);
    expect(res.body.error).toMatch(/closed/);
  });

  it('invalid transition pending → closed is rejected', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'pending' });

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'closed' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/pending/);
  });

  it('re-open from closed is allowed', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'pending' });
    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'resolved' });
    await request(app).patch(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'closed' });

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'open' });

    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe('open');
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/tickets/:id — tags
// ---------------------------------------------------------------------------

describe('PATCH /api/tickets/:id — tags', () => {
  it('tags can be updated via PATCH', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken, { tags: ['billing'] });
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tags: ['billing', 'urgent'] });

    expect(res.status).toBe(200);
    expect(res.body.ticket.tags).toEqual(['billing', 'urgent']);
  });

  it('tags can be cleared by sending empty array', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken, { tags: ['tag1', 'tag2'] });
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tags: [] });

    expect(res.status).toBe(200);
    expect(res.body.ticket.tags).toEqual([]);
  });

  it('returns 400 when tags is not an array', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tags: 'billing' });

    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/tickets/:id — agent assignment
// ---------------------------------------------------------------------------

describe('PATCH /api/tickets/:id — agent assignment', () => {
  it('admin can assign a ticket to an agent', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    const { token: agentToken } = await loginUser('agent@acme.com');

    // Get agent user id from list
    const membersRes = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${adminToken}`);
    const agent = membersRes.body.members.find((m) => m.email === 'agent@acme.com');

    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assigned_agent_id: agent.id });

    expect(res.status).toBe(200);
    expect(res.body.ticket.assigned_agent_id).toBe(agent.id);

    // Agent can now use the assigned token to view (not strictly required but good smoke test)
    const viewRes = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(viewRes.status).toBe(200);
  });

  it('agent can assign a ticket to another agent', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    await inviteUser(adminToken, 'agent2@acme.com', 'agent');
    const { token: agentToken } = await loginUser('agent@acme.com');

    const membersRes = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${adminToken}`);
    const agent2 = membersRes.body.members.find((m) => m.email === 'agent2@acme.com');

    const ticketRes = await createTicket(agentToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ assigned_agent_id: agent2.id });

    expect(res.status).toBe(200);
    expect(res.body.ticket.assigned_agent_id).toBe(agent2.id);
  });

  it('customer cannot assign a ticket', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    const { token: custToken } = await loginUser('cust@acme.com');

    const membersRes = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${adminToken}`);
    const agent = membersRes.body.members.find((m) => m.email === 'agent@acme.com');

    const ticketRes = await createTicket(custToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ assigned_agent_id: agent.id });

    expect(res.status).toBe(403);
  });

  it('returns 400 when assigned_agent_id refers to a customer', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');

    const membersRes = await request(app)
      .get('/api/teams/members')
      .set('Authorization', `Bearer ${adminToken}`);
    const cust = membersRes.body.members.find((m) => m.email === 'cust@acme.com');

    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assigned_agent_id: cust.id });

    expect(res.status).toBe(400);
  });

  it('returns 400 when assigned_agent_id does not exist', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assigned_agent_id: 99999 });

    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/tickets/:id/messages — message threads
// ---------------------------------------------------------------------------

describe('POST /api/tickets/:id/messages', () => {
  it('authenticated user can add a reply to a ticket', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token: custToken } = await loginUser('cust@acme.com');

    const ticketRes = await createTicket(custToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ body: 'Please help me', is_internal: false });

    expect(res.status).toBe(201);
    expect(res.body.message.body).toBe('Please help me');
    expect(res.body.message.is_internal).toBe(false);
    expect(res.body.message.ticket_id).toBe(ticketId);
  });

  it('agent can post an internal note', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token: agentToken } = await loginUser('agent@acme.com');
    const { token: custToken } = await loginUser('cust@acme.com');

    const ticketRes = await createTicket(custToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ body: 'Internal note for agents only', is_internal: true });

    expect(res.status).toBe(201);
    expect(res.body.message.is_internal).toBe(true);
  });

  it('customers cannot see internal notes when fetching a ticket', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'agent@acme.com', 'agent');
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token: agentToken } = await loginUser('agent@acme.com');
    const { token: custToken } = await loginUser('cust@acme.com');

    const ticketRes = await createTicket(custToken);
    const ticketId = ticketRes.body.ticket.id;

    // Agent posts internal note
    await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ body: 'Internal: customer is angry', is_internal: true });

    // Agent also posts public reply
    await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ body: 'Thank you for contacting us', is_internal: false });

    // Customer fetches ticket — should only see the public reply
    const custView = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${custToken}`);

    expect(custView.status).toBe(200);
    expect(custView.body.messages).toHaveLength(1);
    expect(custView.body.messages[0].body).toBe('Thank you for contacting us');

    // Admin/agent fetches ticket — should see both messages
    const agentView = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${agentToken}`);

    expect(agentView.body.messages).toHaveLength(2);
  });

  it('customer cannot post an internal note', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust@acme.com', 'customer');
    const { token: custToken } = await loginUser('cust@acme.com');

    const ticketRes = await createTicket(custToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ body: 'Trying to post internal', is_internal: true });

    expect(res.status).toBe(403);
  });

  it('returns 400 when body is missing', async () => {
    const { token: adminToken } = await registerTeam();
    const ticketRes = await createTicket(adminToken);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ is_internal: false });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/body/i);
  });

  it('returns 404 when ticket does not exist', async () => {
    const { token: adminToken } = await registerTeam();

    const res = await request(app)
      .post('/api/tickets/non-existent-id/messages')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Hello', is_internal: false });

    expect(res.status).toBe(404);
  });

  it('customer cannot add message to another customers ticket', async () => {
    const { token: adminToken } = await registerTeam();
    await inviteUser(adminToken, 'cust1@acme.com', 'customer');
    await inviteUser(adminToken, 'cust2@acme.com', 'customer');
    const { token: t1 } = await loginUser('cust1@acme.com');
    const { token: t2 } = await loginUser('cust2@acme.com');

    const ticketRes = await createTicket(t1);
    const ticketId = ticketRes.body.ticket.id;

    const res = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${t2}`)
      .send({ body: 'Hijacking this ticket', is_internal: false });

    expect(res.status).toBe(403);
  });
});
