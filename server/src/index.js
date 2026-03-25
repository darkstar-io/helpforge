const express = require('express');
const cors = require('cors');
const authRouter = require('./routes/auth');
const teamsRouter = require('./routes/teams');
const ticketsRouter = require('./routes/tickets');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', authRouter);
app.use('/api', teamsRouter);
app.use('/api', ticketsRouter);

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`HelpForge server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
