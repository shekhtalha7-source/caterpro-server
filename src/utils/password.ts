
import bcrypt from "bcrypt";

// 10 salt rounds: good balance of security and speed
const SALT_ROUNDS = 10;

// Hash a plain password before storing it
export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, SALT_ROUNDS);
};

// Compare a plain password with a stored hash (constant-time internally)
export const comparePassword = async (
  password: string,
  passwordHash: string
): Promise<boolean> => {
  return bcrypt.compare(password, passwordHash);
};
