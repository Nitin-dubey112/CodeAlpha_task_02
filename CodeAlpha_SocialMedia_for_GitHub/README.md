# Nukkad - Mini Social Media Platform (CodeAlpha Task 2)

A full-stack social media app built for the CodeAlpha Full Stack Development internship.

## Features
- User registration and login (passwords hashed with bcrypt, JWT sessions)
- User profiles: name, @username, bio, join date, post / follower / following counts, edit profile
- Posts (up to 280 characters) with optional photo, hashtags and @mentions highlighted
- Comments on posts (delete your own comment, or any comment on your post)
- Like / unlike posts (instant update)
- Follow / unfollow users, followers and following lists
- Two feeds: Everyone and Following, with "Load more"
- "Who to follow" suggestions and live people search
- Dark mode, toasts, loading skeletons, mobile friendly

## Tech stack
- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express.js
- Database: SQLite (built into Node.js via `node:sqlite`) with tables users, posts, comments, likes, follows

## How to run
1. Install Node.js LTS (v22 or newer) from https://nodejs.org
2. Open a terminal in this folder (the one with `package.json`) and run:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000

The database (`social.db`) and demo data are created automatically on first run.

Demo login: `priya@demo.com` / `demo1234` (also rahul, ananya, vikram, sana @demo.com, same password).

## Project structure
```
server.js            Express app entry point
db.js                Database schema + demo data
middleware/auth.js   JWT login check (required and optional)
routes/auth.js       /api/auth      register, login
routes/users.js      /api/users     profile, search, follow, suggestions
routes/posts.js      /api/posts     feed, create, delete, like, comments
routes/comments.js   /api/comments  delete comment
public/              Frontend pages, CSS and JS
```

## API
| Method | Endpoint | Login | Purpose |
|--------|----------|-------|---------|
| POST | /api/auth/register | No | Create account |
| POST | /api/auth/login | No | Log in (email or username) |
| GET | /api/users/search?q= | No | Search people |
| GET | /api/users/suggestions | Optional | Who to follow |
| GET | /api/users/:username | Optional | Profile + counts |
| PUT | /api/users/me | Yes | Edit my profile |
| POST | /api/users/:username/follow | Yes | Follow / unfollow |
| GET | /api/users/:username/followers | Optional | Followers list |
| GET | /api/users/:username/following | Optional | Following list |
| GET | /api/posts?feed=&user=&before= | Optional | Feed |
| POST | /api/posts | Yes | Create post |
| DELETE | /api/posts/:id | Yes | Delete my post |
| POST | /api/posts/:id/like | Yes | Like / unlike |
| GET | /api/posts/:id/comments | No | List comments |
| POST | /api/posts/:id/comments | Yes | Add comment |
| DELETE | /api/comments/:id | Yes | Delete comment |
