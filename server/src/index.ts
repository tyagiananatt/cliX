import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { initJobQueue } from './config/queue.js';
import { initVideoPipelineWorkers } from './services/pipeline.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import clipRoutes from './routes/clips.js';
import aiRoutes from './routes/ai.js';
import editorRoutes from './routes/editor.js';
import scheduleRoutes from './routes/schedule.js';
import youtubeRoutes from './routes/youtube.js';
import jobRoutes from './routes/jobs.js';

async function bootstrap() {
  const app = express();

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));

  // Static media serving
  app.use('/uploads', express.static(env.uploadsDir));
  app.use('/exports', express.static(env.exportsDir));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ClipForge AI API', timestamp: new Date().toISOString() });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/clips', clipRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/editor', editorRoutes);
  app.use('/api/schedule', scheduleRoutes);
  app.use('/api/youtube', youtubeRoutes);
  app.use('/api/jobs', jobRoutes);

  app.use(errorHandler);

  await connectDatabase();
  initVideoPipelineWorkers();
  await initJobQueue();

  app.listen(env.port, () => {
    console.log(`[ClipForge AI] Server running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
