import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { crawlRouter } from './routes/crawl.js';
import { exportsRouter } from './routes/exports.js';
import { focusGroupsRouter } from './routes/focusGroups.js';
import { personasRouter } from './routes/personas.js';
import { roleplayRouter } from './routes/roleplay.js';
import { settingsRouter } from './routes/settings.js';
import { surveysRouter } from './routes/surveys.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'baytwin-pi-api', crawlEnabled: true, timestamp: new Date().toISOString() });
  });

  app.use('/api', crawlRouter);
  app.use('/api', personasRouter);
  app.use('/api', focusGroupsRouter);
  app.use('/api', roleplayRouter);
  app.use('/api', surveysRouter);
  app.use('/api', exportsRouter);
  app.use('/api', settingsRouter);

  // Serve built client bundle in production if present
  const clientDist = path.resolve(process.cwd(), '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}
