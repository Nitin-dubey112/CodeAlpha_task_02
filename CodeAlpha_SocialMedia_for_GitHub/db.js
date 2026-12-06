// Built-in SQLite that ships with Node.js (no extra install / no compiling needed)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');

const db = new DatabaseSync(path.join(__dirname, 'social.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// Run a function inside a database transaction
db.transaction = (fn) => (...args) => {
  db.exec('BEGIN');
  try {
    const result = fn(...args);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
};

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL DEFAULT '',
    image TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS likes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, post_id)
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (follower_id, following_id)
  );

  CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
  CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
  CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);
`);

// ---- Demo data on first run (password for all demo users: demo1234) ----
if (Number(db.prepare('SELECT COUNT(*) AS c FROM users').get().c) === 0) {
  const hash = bcrypt.hashSync('demo1234', 10);
  const addUser = db.prepare('INSERT INTO users (name, username, email, password, bio) VALUES (?, ?, ?, ?, ?)');
  const users = [
    ['Priya Sharma', 'priya', 'priya@demo.com', 'Coffee, code and Delhi winters.'],
    ['Rahul Verma', 'rahul', 'rahul@demo.com', 'Cricket fan. Part-time photographer.'],
    ['Ananya Iyer', 'ananya', 'ananya@demo.com', 'Designing things people like to use.'],
    ['Vikram Singh', 'vikram', 'vikram@demo.com', 'Full stack dev in training. Building in public.'],
    ['Sana Khan', 'sana', 'sana@demo.com', 'Books, chai and long walks.'],
  ];
  users.forEach((u) => addUser.run(u[0], u[1], u[2], hash, u[3]));

  const addPost = db.prepare("INSERT INTO posts (user_id, text, created_at) VALUES (?, ?, datetime('now', ?))");
  [
    [1, 'Just shipped my first full-stack project for the CodeAlpha internship! Feels amazing. #webdev #internship', '-2 hours'],
    [2, 'Sunday morning nets session. Nothing beats the smell of fresh grass. #cricket', '-5 hours'],
    [3, 'Design tip: leave more white space than you think you need. Your users will thank you. #design #ux', '-8 hours'],
    [4, 'Day 12 of learning Node.js. Express routes finally make sense! #nodejs #100DaysOfCode', '-12 hours'],
    [5, 'Reading recommendations for the weekend? Currently on a mystery novel streak. #books', '-20 hours'],
    [1, 'Hot take: chai tastes better when you are debugging. #developerlife', '-26 hours'],
    [2, 'Which team are you backing this season? Let the banter begin.', '-30 hours'],
    [3, 'Tried dark mode on my side project today. Why did I wait so long? #darkmode', '-48 hours'],
    [4, 'Welcome to Nukkad! Follow me and let us learn together. #hello', '-50 hours'],
  ].forEach((p) => addPost.run(p[0], p[1], p[2]));

  const addFollow = db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)');
  [[1, 2], [1, 3], [1, 4], [2, 1], [2, 5], [3, 1], [3, 4], [4, 1], [4, 3], [4, 5], [5, 1], [5, 3]].forEach((f) => addFollow.run(f[0], f[1]));

  const addLike = db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)');
  [[2, 1], [3, 1], [4, 1], [5, 1], [1, 3], [4, 3], [5, 3], [1, 4], [3, 4], [1, 2], [3, 5], [2, 8], [4, 8]].forEach((l) => addLike.run(l[0], l[1]));

  const addComment = db.prepare("INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, datetime('now', ?))");
  [
    [1, 2, 'Congratulations! Share the GitHub link.', '-100 minutes'],
    [1, 4, 'Proud of you. Keep building!', '-90 minutes'],
    [3, 1, 'So true. Cramped layouts hurt my eyes.', '-6 hours'],
    [4, 3, 'You will love middleware next.', '-11 hours'],
    [5, 1, 'Try anything by Agatha Christie.', '-18 hours'],
  ].forEach((c) => addComment.run(c[0], c[1], c[2], c[3]));
  console.log('Demo data created (demo logins: priya@demo.com / demo1234).');
}

module.exports = db;
