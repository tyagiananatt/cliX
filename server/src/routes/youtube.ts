import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { dbStore } from '../models/store.js';
import {
  exchangeYouTubeCode,
  getYouTubeOAuthUrl,
  isYouTubeOAuthConfigured,
  verifyYouTubeOAuthState,
} from '../services/video/youtubeUploadService.js';

const router = Router();

router.get('/status', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await dbStore.users.findById(req.userId!);
    const configured = isYouTubeOAuthConfigured();
    const hasRefreshToken = Boolean(user?.youtubeAuth?.refreshToken || env.youtubeRefreshToken);
    res.json({
      configured,
      connected: configured && hasRefreshToken,
      channelTitle: user?.youtubeAuth?.channelTitle || (env.youtubeRefreshToken ? 'Configured via .env' : null),
      redirectUri: env.youtubeRedirectUri,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/auth-url', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const url = getYouTubeOAuthUrl(req.userId!);
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.get('/callback', async (req, res) => {
  const clientBase = env.clientUrl.replace(/\/$/, '');
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const oauthErr = String(req.query.error || '');

    if (oauthErr) {
      res.redirect(`${clientBase}/schedule?youtube=error&msg=${encodeURIComponent(oauthErr)}`);
      return;
    }
    if (!code || !state) {
      res.redirect(`${clientBase}/schedule?youtube=error&msg=${encodeURIComponent('Missing OAuth code or state')}`);
      return;
    }

    const { userId } = verifyYouTubeOAuthState(state);
    const user = await dbStore.users.findById(userId);
    if (!user) {
      res.redirect(`${clientBase}/schedule?youtube=error&msg=${encodeURIComponent('User not found')}`);
      return;
    }

    const tokens = await exchangeYouTubeCode(code);
    const now = new Date().toISOString();
    const filteredAccounts = (user.connectedAccounts || []).filter(
      (a) => a.platform !== 'youtube_shorts'
    );

    await dbStore.users.updateById(userId, {
      youtubeAuth: {
        refreshToken: tokens.refreshToken,
        channelId: tokens.channelId,
        channelTitle: tokens.channelTitle,
        connectedAt: now,
      },
      connectedAccounts: [
        ...filteredAccounts,
        {
          platform: 'youtube_shorts',
          handle: tokens.channelTitle || 'YouTube Channel',
          connectedAt: now,
          isDemo: false,
        },
      ],
    });

    res.redirect(`${clientBase}/schedule?youtube=connected`);
  } catch (err) {
    res.redirect(
      `${clientBase}/schedule?youtube=error&msg=${encodeURIComponent((err as Error).message)}`
    );
  }
});

router.post('/disconnect', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await dbStore.users.findById(req.userId!);
    if (user) {
      const filteredAccounts = (user.connectedAccounts || []).filter(
        (a) => a.platform !== 'youtube_shorts'
      );
      await dbStore.users.updateById(user._id, {
        youtubeAuth: undefined,
        connectedAccounts: filteredAccounts,
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
