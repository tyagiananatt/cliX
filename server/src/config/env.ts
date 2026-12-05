import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(rootDir, '.env') });

function parseApiKeys(...values: Array<string | undefined>): string[] {
  const keys = values
    .flatMap((v) => (v || '').split(/[\s,;]+/))
    .map((k) => k.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
  return Array.from(new Set(keys));
}

const geminiApiKeys = parseApiKeys(
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY_1,
  process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY_3,
  process.env.GEMINI_API_KEYS
);
const groqApiKeys = parseApiKeys(
  process.env.GROQ_API_KEY,
  process.env.GROQ_API_KEY_1,
  process.env.GROQ_API_KEY_2,
  process.env.GROQ_API_KEY_3,
  process.env.GROQ_API_KEYS
);
const openaiApiKeys = parseApiKeys(
  process.env.OPENAI_API_KEY,
  process.env.OPENAI_API_KEY_1,
  process.env.OPENAI_API_KEY_2,
  process.env.OPENAI_API_KEYS
);
const anthropicApiKeys = parseApiKeys(
  process.env.ANTHROPIC_API_KEY,
  process.env.ANTHROPIC_API_KEY_1,
  process.env.ANTHROPIC_API_KEY_2,
  process.env.ANTHROPIC_API_KEYS
);

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'clipforge-dev-secret-key',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/clipforge',
  redisUrl: process.env.REDIS_URL || '',
  geminiApiKey: geminiApiKeys[0] || '',
  geminiApiKeys,
  groqApiKey: groqApiKeys[0] || '',
  groqApiKeys,
  openaiApiKey: openaiApiKeys[0] || '',
  openaiApiKeys,
  anthropicApiKey: anthropicApiKeys[0] || '',
  anthropicApiKeys,
  defaultAiProvider: (process.env.DEFAULT_AI_PROVIDER || 'gemini') as 'gemini' | 'openai' | 'claude',
  elevenlabsApiKey: process.env.ELEVENLABS_API_KEY || '',
  pythonPath: process.env.PYTHON_PATH || 'python',
  usePythonWorker: process.env.USE_PYTHON_WORKER === 'true',
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB || 500),
  igUserId: process.env.IG_USER_ID || '',
  igAccessToken: process.env.IG_ACCESS_TOKEN || '',
  youtubeClientId: process.env.YOUTUBE_CLIENT_ID || '',
  youtubeClientSecret: process.env.YOUTUBE_CLIENT_SECRET || '',
  youtubeRedirectUri:
    process.env.YOUTUBE_REDIRECT_URI ||
    `http://localhost:${Number(process.env.PORT || 5000)}/api/youtube/callback`,
  youtubeRefreshToken: process.env.YOUTUBE_REFRESH_TOKEN || '',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || '',
  rootDir,
  uploadsDir: path.join(rootDir, 'uploads'),
  exportsDir: path.join(rootDir, 'exports'),
  dataDir: path.join(rootDir, 'data'),
};
