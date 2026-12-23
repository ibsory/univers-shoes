import 'dotenv/config';
import pg from 'pg';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
db.on('error', error => console.error('PostgreSQL pool:', error.code || error.name));

export async function transaction(work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
