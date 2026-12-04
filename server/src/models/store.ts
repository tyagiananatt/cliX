import { isMongoConnected, readLocalDb, writeLocalDb, type LocalDbSchema } from '../config/db.js';
import {
  UserModel,
  ProjectModel,
  ClipModel,
  EditConfigModel,
  ScheduledPostModel,
  JobModel,
} from './schemas.js';
import type {
  UserDoc,
  ProjectDoc,
  ClipDoc,
  EditConfigDoc,
  ScheduledPostDoc,
  JobDoc,
} from '../types/models.js';
import type { Model } from 'mongoose';

type CollectionName = keyof LocalDbSchema;

function createRepo<T extends { _id: string }>(
  collection: CollectionName,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mongoModel: Model<any>
) {
  return {
    async findAll(filter: Partial<T> = {}): Promise<T[]> {
      if (isMongoConnected()) {
        const docs = await mongoModel.find(filter).sort({ createdAt: -1 }).lean();
        return docs as unknown as T[];
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      return list
        .filter((item) =>
          Object.entries(filter).every(([k, v]) => (item as Record<string, unknown>)[k] === v)
        )
        .sort((a, b) => {
          const da = (a as Record<string, string>).createdAt || '';
          const dbTime = (b as Record<string, string>).createdAt || '';
          return dbTime.localeCompare(da);
        });
    },

    async findOne(filter: Partial<T>): Promise<T | null> {
      if (isMongoConnected()) {
        const doc = await mongoModel.findOne(filter).lean();
        return (doc as unknown as T) || null;
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      return (
        list.find((item) =>
          Object.entries(filter).every(([k, v]) => (item as Record<string, unknown>)[k] === v)
        ) || null
      );
    },

    async findById(id: string): Promise<T | null> {
      return this.findOne({ _id: id } as Partial<T>);
    },

    async create(doc: T): Promise<T> {
      if (isMongoConnected()) {
        const created = await mongoModel.create(doc);
        return created.toObject() as unknown as T;
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      list.unshift(doc);
      writeLocalDb(db);
      return doc;
    },

    async updateById(id: string, patch: Partial<T>): Promise<T | null> {
      const updatedPatch = { ...patch, updatedAt: new Date().toISOString() };
      if (isMongoConnected()) {
        const updated = await mongoModel
          .findByIdAndUpdate(id, { $set: updatedPatch }, { new: true })
          .lean();
        return (updated as unknown as T) || null;
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      const idx = list.findIndex((item) => item._id === id);
      if (idx === -1) return null;
      list[idx] = { ...list[idx], ...updatedPatch };
      writeLocalDb(db);
      return list[idx];
    },

    async deleteById(id: string): Promise<boolean> {
      if (isMongoConnected()) {
        const res = await mongoModel.deleteOne({ _id: id });
        return res.deletedCount > 0;
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      const next = list.filter((item) => item._id !== id);
      if (next.length === list.length) return false;
      (db[collection] as unknown as T[]) = next;
      writeLocalDb(db);
      return true;
    },

    async deleteMany(filter: Partial<T>): Promise<number> {
      if (isMongoConnected()) {
        const res = await mongoModel.deleteMany(filter);
        return res.deletedCount || 0;
      }
      const db = readLocalDb();
      const list = db[collection] as unknown as T[];
      const next = list.filter(
        (item) =>
          !Object.entries(filter).every(([k, v]) => (item as Record<string, unknown>)[k] === v)
      );
      const removed = list.length - next.length;
      (db[collection] as unknown as T[]) = next;
      writeLocalDb(db);
      return removed;
    },
  };
}

export const dbStore = {
  users: createRepo<UserDoc>('users', UserModel),
  projects: createRepo<ProjectDoc>('projects', ProjectModel),
  clips: createRepo<ClipDoc>('clips', ClipModel),
  editConfigs: createRepo<EditConfigDoc>('editConfigs', EditConfigModel),
  scheduledPosts: createRepo<ScheduledPostDoc>('scheduledPosts', ScheduledPostModel),
  jobs: createRepo<JobDoc>('jobs', JobModel),
};
