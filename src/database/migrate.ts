import fs from 'fs';
import path from 'path';
import pool from './pool';

const runMigration = async () => {
  const client = await pool.connect();
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await client.query(schema);
    console.log('Migration completed successfully');
  } catch (error) {
    console.error('Migration failed', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
};

runMigration();
