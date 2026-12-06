const express = require('express');
const db = require('../db');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();
const meId = (req) => (req.user ? req.user.id : 0);
const count = (sql, ...args) => Number(db.prepare(sql).get(...args).c);
const findUser = (username) => db.prepare('SELECT id, name, username, bio, created_at FROM users WHERE username = ?').get(username);

// Search people by name or username
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim().replace(/[%_]/g, '');
  if (!q) return res.json([]);
  const like = '%' + q + '%';
  res.json(db.prepare('SELECT username, name FROM users WHERE username LIKE ? OR name LIKE ? ORDER BY username LIMIT 6').all(like, like));
});

// "Who to follow"
router.get('/suggestions', optionalAuth, (req, res) => {
  const me = meId(req);
  res.json(db.prepare(`
    SELECT u.username, u.name, u.bio,
      (SELECT COUNT(*) FROM follows f WHERE f.following_id = u.id) AS followers
    FROM users u
    WHERE u.id != ? AND u.id NOT IN (SELECT following_id FROM follows WHERE follower_id = ?)
    ORDER BY followers DESC, u.id LIMIT 5`).all(me, me).map((u) => ({ ...u, followers: Number(u.followers), following: false })));
});

// Edit my profile
router.put('/me', auth, (req, res) => {
  const name = String((req.body || {}).name || '').trim();
  const bio = String((req.body || {}).bio || '').trim();
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Name must be 2 to 40 characters.' });
  if (bio.length > 160) return res.status(400).json({ error: 'Bio can be up to 160 characters.' });
  db.prepare('UPDATE users SET name = ?, bio = ? WHERE id = ?').run(name, bio, req.user.id);
  res.json({ name, bio, username: req.user.username });
});

// Profile page data
router.get('/:username', optionalAuth, (req, res) => {
  const u = findUser(req.params.username);
  if (!u) return res.status(404).json({ error: 'This user does not exist.' });
  const me = meId(req);
  res.json({
    name: u.name, username: u.username, bio: u.bio, created_at: u.created_at,
    posts: count('SELECT COUNT(*) c FROM posts WHERE user_id = ?', u.id),
    followers: count('SELECT COUNT(*) c FROM follows WHERE following_id = ?', u.id),
    following: count('SELECT COUNT(*) c FROM follows WHERE follower_id = ?', u.id),
    isMe: u.id === me,
    isFollowing: count('SELECT COUNT(*) c FROM follows WHERE follower_id = ? AND following_id = ?', me, u.id) > 0,
  });
});

function listUsers(kind) {
  return (req, res) => {
    const u = findUser(req.params.username);
    if (!u) return res.status(404).json({ error: 'This user does not exist.' });
    const me = meId(req);
    const join = kind === 'followers' ? 'f.follower_id' : 'f.following_id';
    const where = kind === 'followers' ? 'f.following_id' : 'f.follower_id';
    const rows = db.prepare(`
      SELECT x.username, x.name, x.bio,
        EXISTS(SELECT 1 FROM follows f2 WHERE f2.follower_id = ? AND f2.following_id = x.id) AS following
      FROM follows f JOIN users x ON x.id = ${join}
      WHERE ${where} = ? ORDER BY f.created_at DESC LIMIT 50`).all(me, u.id);
    res.json(rows.map((r) => ({ ...r, following: !!r.following, isMe: req.user ? r.username.toLowerCase() === req.user.username.toLowerCase() : false })));
  };
}
router.get('/:username/followers', optionalAuth, listUsers('followers'));
router.get('/:username/following', optionalAuth, listUsers('following'));

// Follow / unfollow (toggle)
router.post('/:username/follow', auth, (req, res) => {
  const target = findUser(req.params.username);
  if (!target) return res.status(404).json({ error: 'This user does not exist.' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself.' });
  const exists = db.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND following_id = ?').get(req.user.id, target.id);
  if (exists) db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(req.user.id, target.id);
  else db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(req.user.id, target.id);
  res.json({ following: !exists, followers: count('SELECT COUNT(*) c FROM follows WHERE following_id = ?', target.id) });
});

module.exports = router;
