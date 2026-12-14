import { ConflictError, UnauthorizedError } from '../lib/errors.js';
import { signAuthToken } from '../lib/jwt.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function registerUser(input: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
    },
    select: USER_PUBLIC_SELECT,
  });

  const token = signAuthToken({ sub: user.id, email: user.email });
  return { user, token };
}

export async function loginUser(input: { email: string; password: string }) {
  const userWithHash = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!userWithHash) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await verifyPassword(input.password, userWithHash.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const user = {
    id: userWithHash.id,
    name: userWithHash.name,
    email: userWithHash.email,
    avatarUrl: userWithHash.avatarUrl,
    createdAt: userWithHash.createdAt,
    updatedAt: userWithHash.updatedAt,
  };

  const token = signAuthToken({ sub: user.id, email: user.email });
  return { user, token };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });
  return user;
}

export async function updateUserProfile(
  userId: string,
  input: { name?: string; avatarUrl?: string | null },
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
    },
    select: USER_PUBLIC_SELECT,
  });
}
