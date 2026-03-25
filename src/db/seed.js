/**
 * Seed utility — populates the in-memory store with demo data.
 *
 * Usage:
 *   const { seed } = require('./seed');
 *   seed();   // idempotent: safe to call more than once
 *
 * All seeded records belong to a single demo team so every entity
 * satisfies the teamId multi-tenancy contract.
 */

const { resetStore } = require('./store');
const repos = require('../repositories');

let seeded = false;

function seed({ force = false } = {}) {
  if (seeded && !force) return;

  resetStore();

  // ── Team ────────────────────────────────────────────────────────────────
  const team = repos.teams.create({ name: 'Acme Support', slug: 'acme-support' });
  const teamId = team.id;

  // ── Users ───────────────────────────────────────────────────────────────
  const alice = repos.users.create({
    teamId,
    name: 'Alice Admin',
    email: 'alice@acme.example',
    role: 'admin',
  });

  const bob = repos.users.create({
    teamId,
    name: 'Bob Agent',
    email: 'bob@acme.example',
    role: 'agent',
  });

  // ── Tickets ──────────────────────────────────────────────────────────────
  const ticket1 = repos.tickets.create({
    teamId,
    subject: 'Cannot log in to my account',
    status: 'open',
    priority: 'high',
    assigneeId: bob.id,
  });

  const ticket2 = repos.tickets.create({
    teamId,
    subject: 'Billing question about invoice #1042',
    status: 'pending',
    priority: 'normal',
    assigneeId: alice.id,
  });

  // ── Messages ─────────────────────────────────────────────────────────────
  repos.messages.create({
    teamId,
    ticketId: ticket1.id,
    authorId: bob.id,
    body: 'Hi, I can help you reset your password. Could you share your username?',
  });

  repos.messages.create({
    teamId,
    ticketId: ticket2.id,
    authorId: alice.id,
    body: 'I have forwarded your billing query to the finance team.',
  });

  // ── Attachments ───────────────────────────────────────────────────────────
  repos.attachments.create({
    teamId,
    ticketId: ticket1.id,
    filename: 'screenshot.png',
    url: 'https://cdn.acme.example/screenshot.png',
    size: 24576,
    mimeType: 'image/png',
  });

  // ── Articles ──────────────────────────────────────────────────────────────
  repos.articles.create({
    teamId,
    title: 'How to reset your password',
    body: 'Visit the login page and click "Forgot password" to receive a reset email.',
    slug: 'how-to-reset-password',
    status: 'published',
    authorId: alice.id,
  });

  repos.articles.create({
    teamId,
    title: 'Understanding your invoice',
    body: 'Invoices are generated on the 1st of each month and sent to your billing email.',
    slug: 'understanding-your-invoice',
    status: 'draft',
    authorId: alice.id,
  });

  // ── Notifications ─────────────────────────────────────────────────────────
  repos.notifications.create({
    teamId,
    userId: bob.id,
    type: 'ticket_assigned',
    title: 'New ticket assigned to you',
    body: `Ticket "${ticket1.subject}" has been assigned to you.`,
  });

  // ── Canned Responses ──────────────────────────────────────────────────────
  repos.cannedResponses.create({
    teamId,
    title: 'Password Reset Instructions',
    body: 'To reset your password, please visit https://app.example.com/forgot-password and follow the instructions.',
    shortcut: 'pw-reset',
  });

  repos.cannedResponses.create({
    teamId,
    title: 'Greeting',
    body: 'Hello! Thank you for reaching out to Acme Support. How can I help you today?',
    shortcut: 'hello',
  });

  seeded = true;
  return { teamId, agentIds: [alice.id, bob.id] };
}

module.exports = { seed };
