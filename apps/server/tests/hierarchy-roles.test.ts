import { normalizeUserRole } from '@leadsphere/contracts';
import express, { type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { requireRole } from '../src/modules/auth/auth.middleware.js';

describe('Phase 1: 3-Role Hierarchy & Permissions', () => {
  describe('normalizeUserRole', () => {
    it('normalizes roles to ADMIN, MANAGER, or MEMBER', () => {
      expect(normalizeUserRole('ADMIN')).toBe('ADMIN');
      expect(normalizeUserRole('MANAGER')).toBe('MANAGER');
      expect(normalizeUserRole('LEAD_EXECUTIVE_MANAGER')).toBe('MANAGER');
      expect(normalizeUserRole('MEMBER')).toBe('MEMBER');
      expect(normalizeUserRole('FIELD_EXECUTIVE')).toBe('MEMBER');
      expect(normalizeUserRole('EXECUTIVE')).toBe('MEMBER');
      expect(normalizeUserRole('USER')).toBe('MEMBER');
    });
  });

  describe('requireRole middleware', () => {
    function createTestApp() {
      const app = express();
      app.use(express.json());

      // Mock auth injector
      app.use((req: Request, _res: Response, next) => {
        const role = req.headers['x-test-role'] as string;
        if (role) {
          req.authUser = {
            id: '507f1f77bcf86cd799439011',
            email: 'test@leadsphere.test',
            displayName: 'Test User',
            role: role as any,
          };
        }
        next();
      });

      app.get('/admin-only', requireRole('ADMIN'), (_req, res) => {
        res.json({ ok: true, access: 'admin' });
      });

      app.get('/manager-route', requireRole('ADMIN', 'MANAGER'), (_req, res) => {
        res.json({ ok: true, access: 'manager' });
      });

      app.get('/member-action', requireRole('MEMBER'), (_req, res) => {
        res.json({ ok: true, access: 'member' });
      });

      app.use((err: any, _req: Request, res: Response, _next: any) => {
        res.status(err.statusCode ?? err.status ?? 500).json({ code: err.code, message: err.message });
      });

      return app;
    }

    const app = createTestApp();

    it('allows ADMIN on admin-only route', async () => {
      const res = await request(app).get('/admin-only').set('x-test-role', 'ADMIN');
      expect(res.status).toBe(200);
      expect(res.body.access).toBe('admin');
    });

    it('rejects MANAGER and MEMBER on admin-only route', async () => {
      const res1 = await request(app).get('/admin-only').set('x-test-role', 'MANAGER');
      expect(res1.status).toBe(403);

      const res2 = await request(app).get('/admin-only').set('x-test-role', 'MEMBER');
      expect(res2.status).toBe(403);
    });

    it('allows both ADMIN and MANAGER on manager-route', async () => {
      const resAdmin = await request(app).get('/manager-route').set('x-test-role', 'ADMIN');
      expect(resAdmin.status).toBe(200);

      const resMgr = await request(app).get('/manager-route').set('x-test-role', 'MANAGER');
      expect(resMgr.status).toBe(200);

      // Legacy LEAD_EXECUTIVE_MANAGER also works via normalization
      const resLegacy = await request(app)
        .get('/manager-route')
        .set('x-test-role', 'LEAD_EXECUTIVE_MANAGER');
      expect(resLegacy.status).toBe(200);
    });

    it('rejects MEMBER on manager-route', async () => {
      const res = await request(app).get('/manager-route').set('x-test-role', 'MEMBER');
      expect(res.status).toBe(403);
    });

    it('allows MEMBER on member-action route', async () => {
      const res = await request(app).get('/member-action').set('x-test-role', 'MEMBER');
      expect(res.status).toBe(200);

      // Legacy FIELD_EXECUTIVE also works via normalization
      const resLegacy = await request(app)
        .get('/member-action')
        .set('x-test-role', 'FIELD_EXECUTIVE');
      expect(resLegacy.status).toBe(200);
    });

    it('rejects unauthenticated requests', async () => {
      const res = await request(app).get('/admin-only');
      expect(res.status).toBe(401);
    });
  });
});
