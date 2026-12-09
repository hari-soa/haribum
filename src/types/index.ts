export type AuthProvider = 'google' | 'apple';

export type ThemePreference = 'light' | 'dark' | 'system' | 'custom';

export type AlbumCategory = 'friends' | 'group';

export type MemberStatus = 'pending' | 'accepted' | 'rejected';

export type MediaType = 'photo' | 'video';

export interface User {
  id: string;
  email: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  auth_provider: AuthProvider;
  provider_id: string;
  theme_preference: ThemePreference;
  custom_theme: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

export interface Album {
  id: string;
  name: string;
  category: AlbumCategory;
  owner_id: string;
  cover_url: string | null;
  member_count?: number;
  media_count?: number;
  created_at: Date;
  updated_at: Date;
}

export interface AlbumMember {
  id: string;
  album_id: string;
  user_id: string;
  status: MemberStatus;
  invited_by: string | null;
  joined_at: Date | null;
  created_at: Date;
}

export interface Media {
  id: string;
  album_id: string;
  uploader_id: string;
  type: MediaType;
  url: string;
  thumbnail_url: string | null;
  filename: string;
  mime_type: string;
  size_bytes: number;
  storage_key: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  caption: string | null;
  created_at: Date;
}

export interface JwtPayload {
  userId: string;
  email: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: User;
}
