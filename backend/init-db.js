import { readFile } from 'node:fs/promises';
import { db } from './config/database.js';

try {
  await db.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  console.log('Schéma Univers Shoes initialisé.');
} finally {
  await db.end();
}
