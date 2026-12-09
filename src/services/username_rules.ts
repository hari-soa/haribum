const usernameIsValid = (username: string): boolean => /^[a-zA-Z0-9_]{3,30}$/.test(username);

export { usernameIsValid };
