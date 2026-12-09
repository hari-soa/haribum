import pool from '../database/pool';
import { Media, MediaType } from '../types';

const create = async (data: {
  id: string;
  album_id: string;
  uploader_id: string;
  type: MediaType;
  url: string;
  storage_key: string;
  thumbnail_url?: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  width?: number;
  height?: number;
  duration_seconds?: number;
  caption?: string;
}): Promise<Media> => {
  const result = await pool.query(
    `INSERT INTO media (
      id, album_id, uploader_id, type, url, storage_key, thumbnail_url, filename,
      mime_type, size_bytes, width, height, duration_seconds, caption
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    RETURNING *`,
    [
      data.id,
      data.album_id,
      data.uploader_id,
      data.type,
      data.url,
      data.storage_key,
      data.thumbnail_url || null,
      data.filename,
      data.mime_type,
      data.size_bytes,
      data.width || null,
      data.height || null,
      data.duration_seconds || null,
      data.caption || null,
    ]
  );
  return { ...result.rows[0], size_bytes: Number(result.rows[0].size_bytes) };
};

const findByAlbum = async (albumId: string, limit = 50, offset = 0): Promise<Media[]> => {
  const result = await pool.query(
    `SELECT id, album_id, uploader_id, type, url, thumbnail_url, filename, mime_type,
            storage_key, size_bytes, width, height, duration_seconds, caption, created_at
     FROM media WHERE album_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [albumId, limit, offset]
  );
  return result.rows.map((item) => ({ ...item, size_bytes: Number(item.size_bytes) }));
};

const findById = async (id: string): Promise<Media | null> => {
  const result = await pool.query(
    `SELECT id, album_id, uploader_id, type, url, thumbnail_url, filename, mime_type,
            storage_key, size_bytes, width, height, duration_seconds, caption, created_at
     FROM media WHERE id = $1`,
    [id]
  );
  return result.rows[0] ? { ...result.rows[0], size_bytes: Number(result.rows[0].size_bytes) } : null;
};

const remove = async (id: string): Promise<boolean> => {
  const result = await pool.query('DELETE FROM media WHERE id = $1', [id]);
  return result.rowCount !== null && result.rowCount > 0;
};

export { create, findByAlbum, findById, remove };
