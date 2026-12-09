import * as albumModel from '../models/album_model';
import * as userModel from '../models/user_model';
import { AlbumCategory } from '../types';

const createAlbum = async (
  ownerId: string,
  name: string,
  category: AlbumCategory
) => {
  if (!name || name.trim().length < 1 || name.trim().length > 100) {
    throw new Error('Album name must be between 1 and 100 characters');
  }
  if (category !== 'friends' && category !== 'group') {
    throw new Error('Category must be friends or group');
  }
  return albumModel.create({
    name: name.trim(),
    category,
    owner_id: ownerId,
  });
};

const getUserAlbums = async (userId: string) => {
  return albumModel.findByUser(userId);
};

const getAlbum = async (albumId: string, userId: string) => {
  const isMember = await albumModel.isMember(albumId, userId);
  if (!isMember) {
    throw new Error('Not a member of this album');
  }
  const album = await albumModel.findById(albumId);
  if (!album) {
    throw new Error('Album not found');
  }
  const members = await albumModel.getMembers(albumId);
  return { ...album, members };
};

const updateAlbum = async (
  albumId: string,
  userId: string,
  data: { name?: string; cover_url?: string }
) => {
  const isMember = await albumModel.isMember(albumId, userId);
  if (!isMember) {
    throw new Error('Not a member of this album');
  }
  return albumModel.update(albumId, data);
};

const inviteByUsername = async (
  albumId: string,
  inviterId: string,
  username: string
) => {
  const isMember = await albumModel.isMember(albumId, inviterId);
  if (!isMember) {
    throw new Error('Not a member of this album');
  }
  const album = await albumModel.findById(albumId);
  if (!album) {
    throw new Error('Album not found');
  }
  const targetUser = await userModel.findByUsername(username);
  if (!targetUser) {
    throw new Error('User not found');
  }
  if (targetUser.id === inviterId) {
    throw new Error('Cannot invite yourself');
  }
  const acceptedCount = await albumModel.countAcceptedMembers(albumId);
  if (album.category === 'friends' && acceptedCount >= 2) {
    throw new Error('Friends album is limited to 2 members');
  }
  return albumModel.inviteMember(albumId, targetUser.id, inviterId);
};

const respondToInvite = async (
  albumId: string,
  userId: string,
  accept: boolean
) => {
  const status = accept ? 'accepted' : 'rejected';
  const album = await albumModel.findById(albumId);
  if (!album) {
    throw new Error('Album not found');
  }
  if (accept && album.category === 'friends') {
    const acceptedCount = await albumModel.countAcceptedMembers(albumId);
    if (acceptedCount >= 2) {
      throw new Error('Friends album is limited to 2 members');
    }
  }
  const member = await albumModel.updateMemberStatus(albumId, userId, status);
  if (!member) {
    throw new Error('Invitation not found');
  }
  return member;
};

export {
  createAlbum,
  getUserAlbums,
  getAlbum,
  updateAlbum,
  inviteByUsername,
  respondToInvite,
};
