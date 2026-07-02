const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const rootDir = __dirname;
const dataDir = path.join(rootDir, 'data');

app.use(express.json());
app.use(express.static(path.join(rootDir, 'frontend')));

const dataFiles = {
  users: path.join(dataDir, 'users.json'),
  posts: path.join(dataDir, 'posts.json'),
  comments: path.join(dataDir, 'comments.json'),
  followers: path.join(dataDir, 'followers.json')
};

function ensureFile(filePath, defaultValue) {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
  }
}

function readData(filePath) {
  ensureFile(filePath, []);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeData(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function getUsersWithStats() {
  const users = readData(dataFiles.users);
  const posts = readData(dataFiles.posts);
  const followers = readData(dataFiles.followers);

  return users.map((user) => ({
    ...user,
    postsCount: posts.filter((post) => post.userId === user.id).length,
    followersCount: followers.filter((entry) => entry.followingId === user.id).length,
    followingCount: followers.filter((entry) => entry.followerId === user.id).length
  }));
}

function getUserById(id) {
  return getUsersWithStats().find((user) => user.id === id);
}

function getPostsWithMeta(userId) {
  const posts = readData(dataFiles.posts).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const comments = readData(dataFiles.comments);
  const users = getUsersWithStats();

  return posts.map((post) => {
    const postComments = comments
      .filter((comment) => comment.postId === post.id)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((comment) => ({
        ...comment,
        author: users.find((user) => user.id === comment.userId)
      }));

    return {
      ...post,
      author: users.find((user) => user.id === post.userId),
      comments: postComments,
      likesCount: post.likes?.length || 0,
      likedByCurrentUser: userId ? post.likes?.includes(userId) : false
    };
  });
}

ensureFile(dataFiles.users, [
  {
    id: 'user-1',
    name: 'Maya Chen',
    username: 'maya',
    email: 'maya@example.com',
    bio: 'Product designer crafting calm digital spaces.',
    avatar: 'MC'
  },
  {
    id: 'user-2',
    name: 'Luca Rivera',
    username: 'luca',
    email: 'luca@example.com',
    bio: 'Street photographer chasing golden-hour stories.',
    avatar: 'LR'
  },
  {
    id: 'user-3',
    name: 'Anika Patel',
    username: 'anika',
    email: 'anika@example.com',
    bio: 'Passionate about wellness and vibrant communities.',
    avatar: 'AP'
  }
]);

ensureFile(dataFiles.posts, [
  {
    id: 'post-1',
    userId: 'user-1',
    content: 'Just launched a dreamy new landing page concept. Loving the balance of bold color and calm whitespace.',
    createdAt: '2026-06-30T09:15:00.000Z',
    likes: ['user-2', 'user-3']
  },
  {
    id: 'post-2',
    userId: 'user-2',
    content: 'Golden hour in the city never disappoints. What would your perfect weekend look like?',
    createdAt: '2026-06-30T12:30:00.000Z',
    likes: ['user-1']
  }
]);

ensureFile(dataFiles.comments, [
  {
    id: 'comment-1',
    postId: 'post-1',
    userId: 'user-2',
    text: 'This feels so polished and warm.',
    createdAt: '2026-06-30T09:40:00.000Z'
  }
]);

ensureFile(dataFiles.followers, [
  {
    id: 'follow-1',
    followerId: 'user-2',
    followingId: 'user-1'
  },
  {
    id: 'follow-2',
    followerId: 'user-3',
    followingId: 'user-1'
  }
]);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Mini social network is live' });
});

app.get('/api/users', (req, res) => {
  res.json(getUsersWithStats());
});

app.get('/api/users/:id', (req, res) => {
  const user = getUserById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
});

app.get('/api/users/:id/following', (req, res) => {
  const followers = readData(dataFiles.followers);
  const following = followers
    .filter((entry) => entry.followerId === req.params.id)
    .map((entry) => entry.followingId);
  res.json(following);
});

app.post('/api/auth/register', (req, res) => {
  const users = readData(dataFiles.users);
  const { name, username, email, bio } = req.body;

  if (!name || !username || !email) {
    return res.status(400).json({ message: 'Please provide name, username, and email.' });
  }

  const exists = users.some((user) => user.username === username || user.email === email);
  if (exists) {
    return res.status(409).json({ message: 'A user with that username or email already exists.' });
  }

  const now = new Date().toISOString();
  const newUser = {
    id: `user-${Date.now()}`,
    name,
    username,
    email,
    bio: bio || 'New to the network',
    avatar: username.slice(0, 2).toUpperCase(),
    joinedAt: now,
    lastLoginAt: now,
    isActive: true,
    loginCount: 1
  };

  users.push(newUser);
  writeData(dataFiles.users, users);
  res.status(201).json(newUser);
});

app.post('/api/auth/login', (req, res) => {
  const users = readData(dataFiles.users);
  const { username, email } = req.body;
  const userIndex = users.findIndex((entry) => entry.username === username || entry.email === email);

  if (userIndex === -1) {
    return res.status(404).json({ message: 'No account matched that login detail.' });
  }

  const now = new Date().toISOString();
  const updatedUser = {
    ...users[userIndex],
    lastLoginAt: now,
    isActive: true,
    loginCount: (users[userIndex].loginCount || 0) + 1
  };

  users[userIndex] = updatedUser;
  writeData(dataFiles.users, users);
  res.json(updatedUser);
});

app.get('/api/posts', (req, res) => {
  res.json(getPostsWithMeta(req.query.userId));
});

app.post('/api/posts', (req, res) => {
  const posts = readData(dataFiles.posts);
  const { userId, content } = req.body;

  if (!userId || !content?.trim()) {
    return res.status(400).json({ message: 'A post needs both a user and content.' });
  }

  const newPost = {
    id: `post-${Date.now()}`,
    userId,
    content: content.trim(),
    createdAt: new Date().toISOString(),
    likes: []
  };

  posts.unshift(newPost);
  writeData(dataFiles.posts, posts);
  res.status(201).json(newPost);
});

app.post('/api/posts/:id/like', (req, res) => {
  const posts = readData(dataFiles.posts);
  const { userId } = req.body;
  const post = posts.find((entry) => entry.id === req.params.id);

  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!userId) return res.status(400).json({ message: 'A user id is required' });

  const likes = post.likes || [];
  const hasLiked = likes.includes(userId);
  post.likes = hasLiked ? likes.filter((id) => id !== userId) : [...likes, userId];

  writeData(dataFiles.posts, posts);
  res.json(post);
});

app.post('/api/posts/:id/comments', (req, res) => {
  const comments = readData(dataFiles.comments);
  const { userId, text } = req.body;
  const postId = req.params.id;

  if (!userId || !text?.trim()) {
    return res.status(400).json({ message: 'A comment needs a user and text.' });
  }

  const newComment = {
    id: `comment-${Date.now()}`,
    postId,
    userId,
    text: text.trim(),
    createdAt: new Date().toISOString()
  };

  comments.push(newComment);
  writeData(dataFiles.comments, comments);
  res.status(201).json(newComment);
});

app.post('/api/users/:id/follow', (req, res) => {
  const followers = readData(dataFiles.followers);
  const { followerId } = req.body;
  const targetId = req.params.id;

  if (!followerId) return res.status(400).json({ message: 'A follower id is required' });
  if (followerId === targetId) return res.status(400).json({ message: 'You cannot follow yourself' });

  const existing = followers.find((entry) => entry.followerId === followerId && entry.followingId === targetId);

  if (existing) {
    const nextFollowers = followers.filter((entry) => entry.id !== existing.id);
    writeData(dataFiles.followers, nextFollowers);
    return res.json({ following: false });
  }

  const newFollow = {
    id: `follow-${Date.now()}`,
    followerId,
    followingId: targetId
  };

  followers.push(newFollow);
  writeData(dataFiles.followers, followers);
  res.json({ following: true });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(rootDir, 'frontend', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Mini social media app running at http://localhost:${PORT}`);
});
