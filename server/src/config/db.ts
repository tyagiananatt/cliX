import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './env.js';
import type {
  UserDoc,
  ProjectDoc,
  ClipDoc,
  EditConfigDoc,
  ScheduledPostDoc,
  JobDoc,
} from '../types/models.js';

export interface LocalDbSchema {
  users: UserDoc[];
  projects: ProjectDoc[];
  clips: ClipDoc[];
  editConfigs: EditConfigDoc[];
  scheduledPosts: ScheduledPostDoc[];
  jobs: JobDoc[];
}

const DEFAULT_DB: LocalDbSchema = {
  users: [],
  projects: [],
  clips: [],
  editConfigs: [],
  scheduledPosts: [],
  jobs: [],
};

let mongoConnected = false;
const dbFilePath = path.join(env.dataDir, 'db.json');

function ensureDirs() {
  for (const dir of [env.uploadsDir, env.exportsDir, env.dataDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function readLocalDb(): LocalDbSchema {
  ensureDirs();
  if (!fs.existsSync(dbFilePath)) {
    fs.writeFileSync(dbFilePath, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(dbFilePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    return {
      users: parsed.users || [],
      projects: parsed.projects || [],
      clips: parsed.clips || [],
      editConfigs: parsed.editConfigs || [],
      scheduledPosts: parsed.scheduledPosts || [],
      jobs: parsed.jobs || [],
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function writeLocalDb(data: LocalDbSchema): void {
  ensureDirs();
  fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2), 'utf-8');
}

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'local' }> {
  ensureDirs();
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 2500,
    });
    mongoConnected = true;
    console.log(`[DB] Connected to MongoDB at ${env.mongodbUri}`);
    return { mode: 'mongodb' };
  } catch (err) {
    mongoConnected = false;
    console.warn(
      `[DB] MongoDB unavailable (${(err as Error).message}). Using persistent local JSON store at ${dbFilePath}`
    );
    readLocalDb();
    return { mode: 'local' };
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}
