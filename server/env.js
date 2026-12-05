// Load .env before any module reads process.env (imported first by server.js).
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile('.env');
