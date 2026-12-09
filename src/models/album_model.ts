import pool from '../database/pool';
import { Album, AlbumCategory, AlbumMember } from '../types';

const createWithInvites = async (
  data: { name: string; category: AlbumCategory; owner_id: string },
  inviteeIds: string[]
): Promise<{ album: Album; invitations: AlbumMember[] }> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const albumResult = await client.query(
      `INSERT INTO albums (name, category, owner_id) VALUES ($1, $2, $3) RETURNING *`,
      [data.name, data.category, data.owner_id]
    );
    const album = albumResult.rows[0] as Album;
    await client.query(
      `INSERT INTO album_members (album_id, user_id, status, joined_at)
       VALUES ($1, $2, 'accepted', NOW())`,
      [album.id, data.owner_id]
    );
    const invitations: AlbumMember[] = [];
    for (const inviteeId of inviteeIds) {
      const result = await client.query(
        `INSERT INTO album_members (album_id, user_id, status, invited_by)
         VALUES ($1, $2, 'pending', $3) RETURNING *`,
        [album.id, inviteeId, data.owner_id]
      );
      invitations.push(result.rows[0] as AlbumMember);
    }
    await client.query('COMMIT');
    return { album, invitations };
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
    `SELECT a.*,
            (SELECT COUNT(*)::int FROM album_members m
             WHERE m.album_id = a.id AND m.status = 'accepted') AS member_count,
            (SELECT COUNT(*)::int FROM media md WHERE md.album_id = a.id) AS media_count
     FROM albums a
     INNER JOIN album_members am ON a.id = am.album_id
     WHERE am.user_id = $1 AND am.status = 'accepted'
     ORDER BY a.updated_at DESC`,
    [userId]
  );
  return result.rows;
};

const update = async (
  id: string,
  data: { name: string }
): Promise<Album | null> => {
  const result = await pool.query(
    'UPDATE albums SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
    [data.name, id]
  );
  return result.rows[0] || null;
};

const inviteMember = async (
  albumId: string,
  userId: string,
  invitedBy: string
): Promise<AlbumMember | null> => {
  const result = await pool.query(
    `INSERT INTO album_members (album_id, user_id, status, invited_by)
     VALUES ($1, $2, 'pending', $3)
     ON CONFLICT (album_id, user_id) DO UPDATE
     SET status = 'pending', invited_by = $3, created_at = NOW(), joined_at = NULL
     WHERE album_members.status = 'rejected'
     RETURNING *`,
    [albumId, userId, invitedBy]
  );
  return result.rows[0] || null;
};

const findMember = async (albumId: string, userId: string): Promise<AlbumMember | null> => {
  const result = await pool.query(
    'SELECT * FROM album_members WHERE album_id = $1 AND user_id = $2',
    [albumId, userId]
  );
  return result.rows[0] || null;
};

const respondToInvitation = async (
  invitationId: string,
  userId: string,
  status: 'accepted' | 'rejected'
): Promise<{ member: AlbumMember; album_id: string; changed: boolean } | null> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const target = await client.query(
      'SELECT album_id FROM album_members WHERE id = $1 AND user_id = $2',
      [invitationId, userId]
    );
    if (!target.rows[0]) {
      await client.query('COMMIT');
      return null;
    }
    await client.query('SELECT id FROM albums WHERE id = $1 FOR UPDATE', [target.rows[0].album_id]);
    const result = await client.query(
      'SELECT * FROM album_members WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [invitationId, userId]
    );
    const member = result.rows[0] as AlbumMember | undefined;
    if (!member) {
      await client.query('COMMIT');
      return null;
    }
    if (member.status !== 'pending') {
      await client.query('COMMIT');
      return { member, album_id: member.album_id, changed: false };
    }
    const updated = await client.query(
      `UPDATE album_members SET status = $1, joined_at = $2
       WHERE id = $3 RETURNING *`,
      [status, status === 'accepted' ? new Date() : null, invitationId]
    );
    if (status === 'accepted') {
      const count = await client.query(
        `SELECT COUNT(*)::int AS count FROM album_members
         WHERE album_id = $1 AND status = 'accepted'`,
        [member.album_id]
      );
      await client.query(
        'UPDATE albums SET category = $1, updated_at = NOW() WHERE id = $2',
        [count.rows[0].count === 2 ? 'friends' : 'group', member.album_id]
      );
    }
    await client.query('COMMIT');
    return { member: updated.rows[0] as AlbumMember, album_id: member.album_id, changed: true };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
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

const getInvitations = async (userId: string) => {
  const result = await pool.query(
    `SELECT am.id, am.album_id, a.name AS album_name,
            inviter.username AS inviter_username, invitee.username AS invitee_username,
            am.status, am.created_at
     FROM album_members am
     JOIN albums a ON a.id = am.album_id
     LEFT JOIN users inviter ON inviter.id = am.invited_by
     JOIN users invitee ON invitee.id = am.user_id
     WHERE am.user_id = $1 AND am.status = 'pending'
     ORDER BY am.created_at DESC`,
    [userId]
  );
  return result.rows;
};

export {
  createWithInvites,
  findById,
  findByUser,
  update,
  inviteMember,
  findMember,
  respondToInvitation,
  getMembers,
  isMember,
  getInvitations,
};
