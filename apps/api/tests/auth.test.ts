import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/lib/prisma.js';
import { app, registerAndGetAgent, resetDatabase } from './helpers.js';

describe('Authentication API (/api/v1/auth)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects weak passwords and invalid emails during registration', async () => {
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    const badEmailRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice',
      email: 'not-an-email',
      password: 'ValidPassword123',
    });
    expect(badEmailRes.status).toBe(400);
  });

  it('registers a user, hashes password, sets HTTP-only cookie, and prevents duplicate email', async () => {
    const { res, user } = await registerAndGetAgent({
      name: 'Alice Engineer',
      email: 'alice@devflow.test',
    });

    expect(res.status).toBe(201);
    expect(user.email).toBe('alice@devflow.test');
    expect(user.passwordHash).toBeUndefined();

    const setCookieHeader = res.headers['set-cookie']?.[0] ?? '';
    expect(setCookieHeader).toContain('devflow_token=');
    expect(setCookieHeader).toContain('HttpOnly');

    const dbUser = await prisma.user.findUnique({ where: { email: 'alice@devflow.test' } });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.passwordHash).not.toBe('TestPass123!');
    expect(dbUser!.passwordHash.startsWith('$2')).toBe(true);

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Two',
      email: 'alice@devflow.test',
      password: 'TestPass123!',
    });
    expect(dupRes.status).toBe(409);
  });

  it('enforces authentication on protected routes and supports login/logout lifecycle', async () => {
    const unauthRes = await request(app).get('/api/v1/auth/me');
    expect(unauthRes.status).toBe(401);

    await registerAndGetAgent({
      name: 'Bob Builder',
      email: 'bob@devflow.test',
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@devflow.test',
      password: 'WrongPassword1',
    });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'bob@devflow.test',
      password: 'TestPass123!',
    });
    expect(loginRes.status).toBe(200);

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('bob@devflow.test');

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await agent.get('/api/v1/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });

  it('enforces CORS credentials, SameSite=Lax cookies, and Origin/Referer CSRF protection', async () => {
    await registerAndGetAgent({
      name: 'Carol Prod',
      email: 'carol@devflow.test',
    });

    const allowedLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({
        email: 'carol@devflow.test',
        password: 'TestPass123!',
      });

    expect(allowedLogin.status).toBe(200);
    expect(allowedLogin.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowedLogin.headers['access-control-allow-credentials']).toBe('true');

    const cookie = allowedLogin.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');

    const blockedOrigin = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .send({
        email: 'carol@devflow.test',
        password: 'TestPass123!',
      });
    expect(blockedOrigin.status).toBe(403);

    const blockedReferer = await request(app)
      .post('/api/v1/auth/logout')
      .set('Referer', 'https://evil.example/csrf.html');
    expect(blockedReferer.status).toBe(403);
  });
});
