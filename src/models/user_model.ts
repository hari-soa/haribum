import pool from '../database/pool';
import { User, AuthProvider, ThemePreference } from '../types';

const findById = async (id: string): Promise<User | null> => {
  const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return result.rows[0] || null;
};

const findByEmail = async (email: string): Promise<User | null> => {
  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0] || null;
};

const findByProvider = async (provider: AuthProvider, providerId: string): Promise<User | null> => {
  const result = await pool.query(
    'SELECT * FROM users WHERE auth_provider = $1 AND provider_id = $2',
    [provider, providerId]
  );
  return result.rows[0] || null;
};

const findByUsername = async (username: string): Promise<User | null> => {
  const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
  return result.rows[0] || null;
};

const create = async (data: {
  email: string;
  auth_provider: AuthProvider;
  provider_id: string;
  display_name?: string;
  avatar_url?: string;
}): Promise<User> => {
  const result = await pool.query(
    `INSERT INTO users (email, auth_provider, provider_id, display_name, avatar_url)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [data.email, data.auth_provider, data.provider_id, data.display_name || null, data.avatar_url || null]
  );
  return result.rows[0];
};

const setUsername = async (userId: string, username: string): Promise<User | null> => {
  const result = await pool.query(
    `UPDATE users SET username = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [username, userId]
  );
  return result.rows[0] || null;
};

const updateTheme = async (
  userId: string,
  themePreference: ThemePreference,
  customTheme?: Record<string, unknown>
): Promise<User | null> => {
  const result = await pool.query(
    `UPDATE users SET theme_preference = $1, custom_theme = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
    [themePreference, customTheme ? JSON.stringify(customTheme) : null, userId]
  );
  return result.rows[0] || null;
};

export {
  findById,
  findByEmail,
  findByProvider,
  findByUsername,
  create,
  setUsername,
  updateTheme,
};
