export const usernameIsValid = (username: string): boolean => /^[a-z0-9_]{3,24}$/.test(username);
