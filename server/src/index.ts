import dotenv from 'dotenv';
import path from 'node:path';
import { createApp } from './app.js';
import { initDatabase } from './db/database.js';

dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });
dotenv.config();

const PORT = Number(process.env.PORT) || 3001;

initDatabase();
const app = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BayTwin PI API server running on http://localhost:${PORT}`);
});
