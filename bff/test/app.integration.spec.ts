import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('User Management Integration Tests', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('User Management API', () => {
    it('GET /api/users should return users list', async () => {
      return request(app.getHttpServer())
        .get('/api/users')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    it('GET /api/users with filters should apply search', async () => {
      return request(app.getHttpServer())
        .get('/api/users?search=admin')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    it('GET /api/roles should return roles list', async () => {
      return request(app.getHttpServer())
        .get('/api/roles')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
        });
    });
  });

  describe('User Permissions API', () => {
    it('GET /api/user-permissions should return permissions list', async () => {
      return request(app.getHttpServer())
        .get('/api/user-permissions')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    it('POST /api/user-permissions should create new permission', async () => {
      const newPermission = {
        user: 'test@example.com',
        allow: 'User',
        for_value: 'test@example.com',
        is_default: false
      };

      return request(app.getHttpServer())
        .post('/api/user-permissions')
        .send(newPermission)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(res.body.data).toHaveProperty('name');
          expect(res.body.data.user).toBe(newPermission.user);
        });
    });

    it('GET /api/user-permissions/check should validate permissions', async () => {
      return request(app.getHttpServer())
        .get('/api/user-permissions/check?doctype=User&permission=read&user=test@example.com')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('allowed');
          expect(typeof res.body.allowed).toBe('boolean');
        });
    });
  });

  describe('Health Check', () => {
    it('GET /health should return service status', async () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('status');
          expect(res.body).toHaveProperty('timestamp');
        });
    });
  });
});
