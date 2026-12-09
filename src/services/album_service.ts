import * as albumModel from '../models/album_model';
import * as userModel from '../models/user_model';
import { AlbumCategory } from '../types';
import { HttpError } from '../utils/http_error';
import { albumTypeForMemberCount } from './album_rules';
import { usernameIsValid } from './username_rules';

const createAlbum = async (
  ownerId: string,
  name: unknown,
  usernames: unknown
) => {
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
    throw new HttpError(400, 'invalid_album_name', 'Album name must be between 1 and 100 characters');
  }
  if (!Array.isArray(usernames) || usernames.length < 1 || usernames.length > 49 ||
      usernames.some((username) => typeof username !== 'string' || !usernameIsValid(username)) ||
      new Set(usernames).size !== usernames.length) {
    throw new HttpError(400, 'invalid_members', 'Provide 1-49 unique, valid member usernames');
  }
  const users = await userModel.findByUsernames(usernames);
  if (users.length !== usernames.length) {
    throw new HttpError(404, 'user_not_found', 'One or more member usernames do not exist');
  }
  if (users.some((user) => user.id === ownerId)) {
    throw new HttpError(400, 'self_invitation', 'The album creator is already a member');
  }
  const category: AlbumCategory = albumTypeForMemberCount(users.length + 1);
  return albumModel.createWithInvites(
    { name: name.trim(), category, owner_id: ownerId },
    users.map((user) => user.id)
  );
};

const getUserAlbums = async (userId: string) => {
  return albumModel.findByUser(userId);
};

const getAlbum = async (albumId: string, userId: string) => {
  const isMember = await albumModel.isMember(albumId, userId);
  if (!isMember) {
    throw new HttpError(404, 'album_not_found', 'Album not found');
  }
  const album = await albumModel.findById(albumId);
  if (!album) {
    throw new HttpError(404, 'album_not_found', 'Album not found');
  }
  const members = await albumModel.getMembers(albumId);
  return { ...album, members };
};

const updateAlbum = async (
  albumId: string,
  userId: string,
  data: { name: unknown }
) => {
  await getAlbum(albumId, userId);
  if (typeof data.name !== 'string' || data.name.trim().length < 1 || data.name.trim().length > 100) {
    throw new HttpError(400, 'invalid_album_name', 'Album name must be between 1 and 100 characters');
  }
  const album = await albumModel.update(albumId, { name: data.name.trim() });
  if (!album) {
    throw new HttpError(404, 'album_not_found', 'Album not found');
  }
  return album;
};

const inviteByUsername = async (
  albumId: string,
  inviterId: string,
  username: unknown
) => {
  await getAlbum(albumId, inviterId);
  if (typeof username !== 'string' || !usernameIsValid(username)) {
    throw new HttpError(400, 'invalid_username', 'Provide a valid username');
  }
  const targetUser = await userModel.findByUsername(username);
  if (!targetUser) {
    throw new HttpError(404, 'user_not_found', 'User not found');
  }
  if (targetUser.id === inviterId) {
    throw new HttpError(409, 'already_member', 'You are already an album member');
  }
  const currentMember = await albumModel.findMember(albumId, targetUser.id);
  if (currentMember?.status === 'accepted') {
    throw new HttpError(409, 'already_member', 'That user is already an album member');
  }
  if (currentMember?.status === 'pending') {
    throw new HttpError(409, 'invitation_pending', 'A pending invitation already exists for that user');
  }
  const invitation = await albumModel.inviteMember(albumId, targetUser.id, inviterId);
  if (!invitation) {
    throw new HttpError(409, 'invitation_pending', 'A pending invitation already exists for that user');
  }
  return invitation;
};

const respondToInvite = async (
  invitationId: string,
  userId: string,
  accept: boolean
) => {
  const result = await albumModel.respondToInvitation(
    invitationId,
    userId,
    accept ? 'accepted' : 'rejected'
  );
  if (!result) {
    throw new HttpError(404, 'invitation_not_found', 'Invitation not found');
  }
  if (!result.changed) {
    throw new HttpError(409, 'invitation_resolved', 'Invitation has already been resolved');
  }
  return { ...result.member, album_id: result.album_id };
};

const getUserInvitations = async (userId: string) => albumModel.getInvitations(userId);

export {
  createAlbum,
  getUserAlbums,
  getAlbum,
  updateAlbum,
  inviteByUsername,
  respondToInvite,
  getUserInvitations,
};
