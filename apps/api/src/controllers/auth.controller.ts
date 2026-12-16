import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../lib/errors.js';
import * as authService from '../services/auth.service.js';

function getBaseCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.cookieSecure,
    path: '/',
  };
}

function getCookieOptions() {
  return {
    ...getBaseCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user, token } = await authService.registerUser(req.body);
    res.cookie(env.COOKIE_NAME, token, getCookieOptions());
    res.status(201).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user, token } = await authService.loginUser(req.body);
    res.cookie(env.COOKIE_NAME, token, getCookieOptions());
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.clearCookie(env.COOKIE_NAME, getBaseCookieOptions());
  res.status(200).json({ success: true, data: { message: 'Logged out successfully' } });
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const profile = await authService.getUserProfile(req.user.id);
    if (!profile) {
      throw new UnauthorizedError();
    }
    res.status(200).json({ success: true, data: { user: profile } });
  } catch (error) {
    next(error);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const user = await authService.updateUserProfile(req.user.id, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}
