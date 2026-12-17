import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gogCatalog } from './gog';
import { steamStore } from './steam';

const app = express();
const dist = fileURLToPath(new URL('../dist', import.meta.url));
app.get('/api/gog/catalog', gogCatalog);
app.get('/api/steam/store', steamStore);
app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
app.listen(Number(process.env.PORT) || 3000, () => console.log('Game Price Tracker server ready'));
