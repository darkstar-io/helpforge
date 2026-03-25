const { getDb } = require('../db');

/**
 * SLA thresholds by priority (hours).
 * A ticket is SLA-compliant if it is resolved within this window,
 * or if it is still open and the deadline has not yet passed.
 */
const SLA_HOURS = { urgent: 24, high: 48, medium: 72, low: 120 };

/**
 * Parse a stored ISO-ish datetime string ("YYYY-MM-DD HH:MM:SS") into a Date.
 */
function parseTs(ts) {
  return new Date(ts.replace(' ', 'T'));
}

/**
 * Compute all analytics metrics from the in-memory store.
 *
 * Returns:
 *   avg_first_response_minutes  — average time (min) from ticket creation to first agent reply
 *   sla_compliance_percent      — % of tickets that met their SLA
 *   by_status                   — [{ status, count }]
 *   by_agent                    — [{ agent, count }]
 *   by_tag                      — [{ tag, count }]
 *   daily_volume                — [{ date, count }] sorted ascending, last 30 days
 *   total_tickets               — total number of tickets in the store
 */
function computeAnalytics() {
  const db = getDb();
  const tickets = db.tickets || [];
  const messages = db.messages || [];
  const users = db.users || [];

  const agentIds = new Set(
    users.filter(u => u.role === 'agent' || u.role === 'admin').map(u => u.id)
  );

  // --- Average first response time -----------------------------------------
  let totalResponseMs = 0;
  let responseCount = 0;

  for (const ticket of tickets) {
    const firstAgentMsg = messages
      .filter(m => m.ticket_id === ticket.id && !m.is_internal && agentIds.has(m.author_id))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];

    if (firstAgentMsg) {
      const created = parseTs(ticket.created_at);
      const responded = parseTs(firstAgentMsg.created_at);
      totalResponseMs += responded - created;
      responseCount++;
    }
  }

  const avgFirstResponseMinutes =
    responseCount > 0
      ? Math.round((totalResponseMs / responseCount / 60000) * 10) / 10
      : 0;

  // --- SLA compliance -------------------------------------------------------
  const now = new Date();
  let slaCompliant = 0;

  for (const ticket of tickets) {
    const created = parseTs(ticket.created_at);
    const slaMs = (SLA_HOURS[ticket.priority] || 72) * 3600000;
    const slaDeadline = new Date(created.getTime() + slaMs);

    if (ticket.status === 'resolved' || ticket.status === 'closed') {
      const resolved = parseTs(ticket.updated_at);
      if (resolved <= slaDeadline) slaCompliant++;
    } else {
      if (now <= slaDeadline) slaCompliant++;
    }
  }

  const slaCompliancePercent =
    tickets.length > 0 ? Math.round((slaCompliant / tickets.length) * 100) : 100;

  // --- Breakdown by status --------------------------------------------------
  const statusMap = {};
  for (const t of tickets) {
    statusMap[t.status] = (statusMap[t.status] || 0) + 1;
  }
  const byStatus = Object.entries(statusMap).map(([status, count]) => ({ status, count }));

  // --- Breakdown by agent ---------------------------------------------------
  const agentMap = {};
  for (const t of tickets) {
    if (t.assigned_agent_id) {
      const u = users.find(x => x.id === t.assigned_agent_id);
      const label = u ? u.email : t.assigned_agent_id;
      agentMap[label] = (agentMap[label] || 0) + 1;
    }
  }
  const unassigned = tickets.filter(t => !t.assigned_agent_id).length;
  if (unassigned > 0) agentMap['Unassigned'] = unassigned;
  const byAgent = Object.entries(agentMap).map(([agent, count]) => ({ agent, count }));

  // --- Breakdown by tag -----------------------------------------------------
  const tagMap = {};
  for (const t of tickets) {
    for (const tag of t.tags || []) {
      tagMap[tag] = (tagMap[tag] || 0) + 1;
    }
  }
  const byTag = Object.entries(tagMap).map(([tag, count]) => ({ tag, count }));

  // --- Daily volume (last 30 days) ------------------------------------------
  const cutoff = new Date(now.getTime() - 30 * 86400000);
  const dayMap = {};
  for (const t of tickets) {
    const created = parseTs(t.created_at);
    if (created >= cutoff) {
      const day = t.created_at.slice(0, 10);
      dayMap[day] = (dayMap[day] || 0) + 1;
    }
  }
  const dailyVolume = Object.entries(dayMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  return {
    avg_first_response_minutes: avgFirstResponseMinutes,
    sla_compliance_percent: slaCompliancePercent,
    by_status: byStatus,
    by_agent: byAgent,
    by_tag: byTag,
    daily_volume: dailyVolume,
    total_tickets: tickets.length,
  };
}

module.exports = { computeAnalytics };
