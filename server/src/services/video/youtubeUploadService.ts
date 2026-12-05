import fs from 'fs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const YOUTUBE_CHANNELS_URL = 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true';
const YOUTUBE_UPLOAD_URL =
  'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';

export function isYouTubeOAuthConfigured(): boolean {
  return Boolean(env.youtubeClientId && env.youtubeClientSecret);
}

/**
 * Generates the Google OAuth 2.0 consent URL with a signed state token for the user.
 */
export function getYouTubeOAuthUrl(userId: string): string {
  if (!isYouTubeOAuthConfigured()) {
    throw new Error('YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET must be set in .env');
  }

  const state = jwt.sign({ userId, purpose: 'youtube_oauth' }, env.jwtSecret, {
    expiresIn: '15m',
  });

  const params = new URLSearchParams({
    client_id: env.youtubeClientId,
    redirect_uri: env.youtubeRedirectUri,
    response_type: 'code',
    scope: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export function verifyYouTubeOAuthState(state: string): { userId: string } {
  const decoded = jwt.verify(state, env.jwtSecret) as { userId?: string; purpose?: string };
  if (!decoded.userId || decoded.purpose !== 'youtube_oauth') {
    throw new Error('Invalid OAuth state');
  }
  return { userId: decoded.userId };
}

/**
 * Exchanges an OAuth authorization code for a refresh token and fetches the channel title.
 */
export async function exchangeYouTubeCode(code: string): Promise<{
  refreshToken: string;
  accessToken: string;
  channelId?: string;
  channelTitle?: string;
}> {
  const body = new URLSearchParams({
    code,
    client_id: env.youtubeClientId,
    client_secret: env.youtubeClientSecret,
    redirect_uri: env.youtubeRedirectUri,
    grant_type: 'authorization_code',
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || tokenData.error || `Google OAuth token error (${tokenRes.status})`
    );
  }

  if (!tokenData.refresh_token) {
    throw new Error(
      'Google did not return a refresh_token. Revoke app access in your Google Account permissions and reconnect.'
    );
  }

  let channelId: string | undefined;
  let channelTitle: string | undefined;
  try {
    const chRes = await fetch(YOUTUBE_CHANNELS_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (chRes.ok) {
      const chData = (await chRes.json()) as {
        items?: Array<{ id?: string; snippet?: { title?: string } }>;
      };
      channelId = chData.items?.[0]?.id;
      channelTitle = chData.items?.[0]?.snippet?.title;
    }
  } catch {
    // Non-fatal if channel title lookup fails
  }

  return {
    refreshToken: tokenData.refresh_token,
    accessToken: tokenData.access_token,
    channelId,
    channelTitle,
  };
}

async function getFreshAccessToken(refreshToken: string): Promise<string> {
  const body = new URLSearchParams({
    client_id: env.youtubeClientId,
    client_secret: env.youtubeClientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Failed to refresh YouTube access token (${res.status})`
    );
  }
  return data.access_token;
}

/**
 * Uploads a local MP4 file to YouTube as a Short via YouTube Data API v3 resumable upload.
 */
export async function uploadVideoToYouTube(params: {
  refreshToken: string;
  filePath: string;
  title: string;
  description: string;
  tags?: string[];
  privacyStatus?: 'public' | 'unlisted' | 'private';
}): Promise<{ videoId: string; youtubeUrl: string }> {
  if (!fs.existsSync(params.filePath)) {
    throw new Error('Rendered MP4 file not found on disk.');
  }

  const accessToken = await getFreshAccessToken(params.refreshToken);
  const fileBuffer = fs.readFileSync(params.filePath);
  const privacy = params.privacyStatus || 'public';

  const safeTitle = (params.title || 'ClipForge Short').slice(0, 100);
  const safeDesc = params.description.includes('#Shorts')
    ? params.description
    : `${params.description}\n\n#Shorts`.trim();

  // Step 1: Initiate resumable upload session
  const initRes = await fetch(YOUTUBE_UPLOAD_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(fileBuffer.byteLength),
      'X-Upload-Content-Type': 'video/mp4',
    },
    body: JSON.stringify({
      snippet: {
        title: safeTitle,
        description: safeDesc.slice(0, 5000),
        tags: (params.tags || ['Shorts', 'ClipForge']).map((t) => t.replace(/^#/, '')).slice(0, 15),
        categoryId: '22',
      },
      status: {
        privacyStatus: privacy,
        selfDeclaredMadeForKids: false,
      },
    }),
  });

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`YouTube upload init failed (${initRes.status}): ${errText.slice(0, 250)}`);
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube API did not return a resumable upload Location URL.');
  }

  // Step 2: Upload MP4 bytes
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(fileBuffer.byteLength),
    },
    body: fileBuffer,
  });

  const putData = (await putRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!putRes.ok || !putData.id) {
    throw new Error(
      putData.error?.message || `YouTube video upload failed (${putRes.status})`
    );
  }

  return {
    videoId: putData.id,
    youtubeUrl: `https://youtube.com/shorts/${putData.id}`,
  };
}
