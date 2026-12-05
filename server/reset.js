// Restore the clean showcase state: drops and reseeds the database.
import './env.js';
import { init } from './db.js';
init({ reset: true });
console.log('Showcase data restored.');
