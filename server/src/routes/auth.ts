import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { dbStore } from '../models/store.js';
import { requireAuth, signToken, type AuthRequest } from '../middleware/auth.js';
import type { UserDoc } from '../types/models.js';

const router = Router();

function sanitizeUser(user: UserDoc) {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };
    if (!name || !email || !password || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
      return;
    }

    const existing = await dbStore.users.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const user: UserDoc = {
      _id: uuid(),
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash: await bcrypt.hash(password, 10),
      preferredAiProvider: 'gemini',
      preferredLanguage: 'en',
      connectedAccounts: [],
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.users.create(user);
    const token = signToken(user._id, user.email);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await dbStore.users.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user._id, user.email);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/demo-login', async (_req, res, next) => {
  try {
    const demoEmail = 'creator@clipforge.ai';
    let user = await dbStore.users.findOne({ email: demoEmail });
    if (!user) {
      const now = new Date().toISOString();
      user = {
        _id: uuid(),
        name: 'Alex Rivera (Demo)',
        email: demoEmail,
        passwordHash: await bcrypt.hash('demo1234', 10),
        preferredAiProvider: 'gemini',
        preferredLanguage: 'en',
        connectedAccounts: [
          {
            platform: 'youtube_shorts',
            handle: '@AlexCreatesShorts',
            connectedAt: now,
            isDemo: true,
          },
          {
            platform: 'instagram_reels',
            handle: '@alex.reels',
            connectedAt: now,
            isDemo: true,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      await dbStore.users.create(user);
    }

    const token = signToken(user._id, user.email);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await dbStore.users.findById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.patch('/settings', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const { name, preferredAiProvider, preferredLanguage } = req.body as Partial<UserDoc>;
    const updated = await dbStore.users.updateById(req.userId!, {
      ...(name ? { name } : {}),
      ...(preferredAiProvider ? { preferredAiProvider } : {}),
      ...(preferredLanguage ? { preferredLanguage } : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
});

export default router;
