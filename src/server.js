const express = require('express');
const cors = require('cors');
const path = require('path');
const todosRouter = require('./routes/todos');
const authRouter = require('./routes/auth.routes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.use('/api/auth', authRouter);
app.use('/api/todos', todosRouter);

app.get('/api/protected-example', require('./middleware/auth.middleware'), (req, res) => {
  res.json({ message: 'Access granted', user: req.user });
});

// Fallback: serve index.html for non-API routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = { app };
