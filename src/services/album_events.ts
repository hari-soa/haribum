import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import config from '../config';
import pool from '../database/pool';

export interface AlbumEvent {
  id: string;
  album_id: string;
  type: string;
  data: Record<string, unknown>;
  created_at: string;
}

export const publishAlbumEvent = async (
  albumId: string,
  type: string,
  data: Record<string, unknown>
): Promise<void> => {
  const event: AlbumEvent = {
    id: `${Date.now()}-${randomUUID()}`,
    album_id: albumId,
    type,
    data,
    created_at: new Date().toISOString(),
  };
  await pool.query("SELECT pg_notify('album_events', $1)", [JSON.stringify(event)]);
};

export const subscribeToAlbumEvents = async (
  albumId: string,
  listener: (event: AlbumEvent) => void,
  onError: (error: Error) => void
): Promise<() => Promise<void>> => {
  const client = new Client({ connectionString: config.databaseUrl });
  await client.connect();
  const onNotification = (message: { payload?: string }): void => {
    if (!message.payload) {
      return;
    }
    let event: AlbumEvent;
    try {
      event = JSON.parse(message.payload) as AlbumEvent;
    } catch {
      onError(new Error('Received an invalid album event notification'));
      return;
    }
    if (event.album_id === albumId) {
      listener(event);
    }
  };
  client.on("notification", onNotification);
  client.on("error", onError);
  try {
    await client.query('LISTEN album_events');
  } catch (error) {
    client.removeListener('notification', onNotification);
    client.removeListener('error', onError);
    await client.end();
    throw error;
  }
  return async () => {
    client.removeListener("notification", onNotification);
    client.removeListener("error", onError);
    await client.query("UNLISTEN album_events");
    await client.end();
  };
};
