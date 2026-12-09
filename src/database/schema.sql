CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255),
  username VARCHAR(50) UNIQUE NOT NULL,
  display_name VARCHAR(100),
  avatar_url TEXT,
  auth_provider VARCHAR(20) NOT NULL CHECK (auth_provider IN ('google', 'apple')),
  provider_id VARCHAR(255) NOT NULL,
  theme_preference VARCHAR(20) DEFAULT 'system' CHECK (theme_preference IN ('light', 'dark', 'system', 'custom')),
  custom_theme JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (auth_provider, provider_id)
);

CREATE TABLE IF NOT EXISTS albums (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  category VARCHAR(20) NOT NULL CHECK (category IN ('friends', 'group')),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cover_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS album_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  album_id UUID NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  invited_by UUID REFERENCES users(id),
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (album_id, user_id)
);

CREATE TABLE IF NOT EXISTS media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  album_id UUID NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  uploader_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('photo', 'video')),
  url TEXT NOT NULL,
  thumbnail_url TEXT,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes BIGINT NOT NULL,
  storage_key TEXT,
  width INTEGER,
  height INTEGER,
  duration_seconds INTEGER,
  caption TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
DO $$
DECLARE
  user_record RECORD;
  generated_username TEXT;
BEGIN
  FOR user_record IN
    SELECT id FROM users WHERE username IS NULL OR trim(username) = ''
  LOOP
    generated_username := 'user_' || substring(replace(user_record.id::text, '-', '') from 1 for 16);
    LOOP
      BEGIN
        UPDATE users SET username = generated_username WHERE id = user_record.id;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        generated_username := 'user_' || substring(md5(user_record.id::text || random()::text) from 1 for 19);
      END;
    END LOOP;
  END LOOP;
END
$$;
ALTER TABLE users ALTER COLUMN username SET NOT NULL;
ALTER TABLE media ADD COLUMN IF NOT EXISTS storage_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_storage_key_unique
  ON media(storage_key) WHERE storage_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_albums_owner ON albums(owner_id);
CREATE INDEX IF NOT EXISTS idx_album_members_album ON album_members(album_id);
CREATE INDEX IF NOT EXISTS idx_album_members_user ON album_members(user_id);
CREATE INDEX IF NOT EXISTS idx_media_album ON media(album_id);
CREATE INDEX IF NOT EXISTS idx_media_uploader ON media(uploader_id);
CREATE INDEX IF NOT EXISTS idx_media_created ON media(created_at DESC);
