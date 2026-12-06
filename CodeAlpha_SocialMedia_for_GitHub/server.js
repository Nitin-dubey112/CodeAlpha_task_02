const express = require('express');
const path = require('path');
require('./db'); // creates tables + demo data

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '3mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/comments', require('./routes/comments'));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// JSON errors (for example, a photo that is too big)
app.use((err, req, res, next) => {
  const tooLarge = err && err.type === 'entity.too.large';
  res.status(tooLarge ? 413 : 500).json({ error: tooLarge ? 'That photo is too large.' : 'Server error. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`Nukkad is running at http://localhost:${PORT}`);
});
