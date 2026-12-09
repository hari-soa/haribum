import pool from '../database/pool';
import { Album, AlbumCategory, AlbumMember, MemberStatus } from '../types';

const create = async (data: {
  name: string;
  category: AlbumCategory;
  owner_id: string;
}): Promise<Album> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const albumResult = await client.query(
      `INSERT INTO albums (name, category, owner_id) VALUES ($1, $2, $3) RETURNING *`,
      [data.name, data.category, data.owner_id]
    );
    const album = albumResult.rows[0];
    await client.query(
      `INSERT INTO album_members (album_id, user_id, status, joined_at)
       VALUES ($1, $2, 'accepted', NOW())`,
      [album.id, data.owner_id]
    );
    await client.query('COMMIT');
    return album;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const findById = async (id: string): Promise<Album | null> => {
  const result = await pool.query('SELECT * FROM albums WHERE id = $1', [id]);
  return result.rows[0] || null;
};

const findByUser = async (userId: string): Promise<Album[]> => {
  const result = await pool.query(
    `SELECT a.* FROM albums a
     INNER JOIN album_members am ON a.id = am.album_id
     WHERE am.user_id = $1 AND am.status = 'accepted'
     ORDER BY a.updated_at DESC`,
    [userId]
  );
  return result.rows;
};

const update = async (
  id: string,
  data: { name?: string; cover_url?: string }
): Promise<Album | null> => {
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;
  if (data.name !== undefined) {
    fields.push(`name = $${idx++}`);
    values.push(data.name);
  }
  if (data.cover_url !== undefined) {
    fields.push(`cover_url = $${idx++}`);
    values.push(data.cover_url);
  }
  if (fields.length === 0) return findById(id);
  fields.push(`updated_at = NOW()`);
  values.push(id);
  const result = await pool.query(
    `UPDATE albums SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return result.rows[0] || null;
};

const inviteMember = async (
  albumId: string,
  userId: string,
  invitedBy: string
): Promise<AlbumMember> => {
  const result = await pool.query(
    `INSERT INTO album_members (album_id, user_id, status, invited_by)
     VALUES ($1, $2, 'pending', $3)
     ON CONFLICT (album_id, user_id) DO UPDATE SET status = 'pending', invited_by = $3
     RETURNING *`,
    [albumId, userId, invitedBy]
  );
  return result.rows[0];
};

const updateMemberStatus = async (
  albumId: string,
  userId: string,
  status: MemberStatus
): Promise<AlbumMember | null> => {
  const joinedAt = status === 'accepted' ? 'NOW()' : 'NULL';
  const result = await pool.query(
    `UPDATE album_members SET status = $1, joined_at = ${joinedAt}
     WHERE album_id = $2 AND user_id = $3 RETURNING *`,
    [status, albumId, userId]
  );
  return result.rows[0] || null;
};

const getMembers = async (albumId: string): Promise<AlbumMember[]> => {
  const result = await pool.query(
    `SELECT * FROM album_members WHERE album_id = $1 ORDER BY created_at`,
    [albumId]
  );
  return result.rows;
};

const isMember = async (albumId: string, userId: string): Promise<boolean> => {
  const result = await pool.query(
    `SELECT 1 FROM album_members WHERE album_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [albumId, userId]
  );
  return result.rowCount !== null && result.rowCount > 0;
};

const countAcceptedMembers = async (albumId: string): Promise<number> => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM album_members WHERE album_id = $1 AND status = 'accepted'`,
    [albumId]
  );
  return result.rows[0].count;
};

export {
  create,
  findById,
  findByUser,
  update,
  inviteMember,
  updateMemberStatus,
  getMembers,
  isMember,
  countAcceptedMembers,
};
