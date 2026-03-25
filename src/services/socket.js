/**
 * Socket.io service — manages real-time connections, presence tracking,
 * and event broadcasting for tickets and agents.
 *
 * Rooms:
 *   "team:default"  — all authenticated users share one room (single-tenant todo app)
 *
 * Events emitted to clients:
 *   ticket:created       { ticket }
 *   ticket:updated       { ticket }
 *   ticket:deleted       { id }
 *   presence:update      { agentId, email, online }
 *   presence:list        [{ agentId, email, online }]
 */

const jwt = require('jsonwebtoken');

/** agentId → { agentId, email, socketIds: Set<string> } */
const presenceMap = new Map();

function teamRoom() {
  return 'team:default';
}

function getPresenceList() {
  return Array.from(presenceMap.values()).map(({ agentId, email, socketIds }) => ({
    agentId,
    email,
    online: socketIds.size > 0,
  }));
}

function init(io) {
  // Authenticate every incoming socket via JWT in handshake auth or query.
  io.use((socket, next) => {
    const token =
      (socket.handshake.auth && socket.handshake.auth.token) ||
      socket.handshake.query.token;

    if (!token) {
      // Allow unauthenticated sockets — they just won't join a team room.
      socket.user = null;
      return next();
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = { id: decoded.id, email: decoded.email };
      return next();
    } catch {
      socket.user = null;
      return next();
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;

    if (user) {
      // Join team room.
      socket.join(teamRoom());

      // Track presence.
      if (!presenceMap.has(user.id)) {
        presenceMap.set(user.id, { agentId: user.id, email: user.email, socketIds: new Set() });
      }
      const entry = presenceMap.get(user.id);
      const wasOffline = entry.socketIds.size === 0;
      entry.socketIds.add(socket.id);

      if (wasOffline) {
        // Broadcast that this agent came online.
        io.to(teamRoom()).emit('presence:update', {
          agentId: user.id,
          email: user.email,
          online: true,
        });
      }

      // Send the full presence list to the newly connected agent.
      socket.emit('presence:list', getPresenceList());
    }

    socket.on('disconnect', () => {
      if (!user) return;

      const entry = presenceMap.get(user.id);
      if (!entry) return;
      entry.socketIds.delete(socket.id);

      if (entry.socketIds.size === 0) {
        // Agent went fully offline.
        io.to(teamRoom()).emit('presence:update', {
          agentId: user.id,
          email: user.email,
          online: false,
        });
      }
    });
  });
}

/**
 * Broadcast ticket events to all members of the team room.
 * Called from controllers after each mutating operation.
 */
function broadcastTicketCreated(io, ticket) {
  io.to(teamRoom()).emit('ticket:created', { ticket });
}

function broadcastTicketUpdated(io, ticket) {
  io.to(teamRoom()).emit('ticket:updated', { ticket });
}

function broadcastTicketDeleted(io, id) {
  io.to(teamRoom()).emit('ticket:deleted', { id });
}

/** Reset presence (used in tests). */
function resetPresence() {
  presenceMap.clear();
}

module.exports = {
  init,
  broadcastTicketCreated,
  broadcastTicketUpdated,
  broadcastTicketDeleted,
  resetPresence,
  getPresenceList,
};
