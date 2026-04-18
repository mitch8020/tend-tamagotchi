import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Tend Tamagotchi API (e2e)', () => {
  let app: INestApplication<App>;
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    jest.setTimeout(60_000);
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.CORS_ORIGIN = 'http://localhost:3000';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await mongoServer.stop();
  });

  it('serves a public health endpoint', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body.status).toBe('ok');
  });

  it('rejects missing device IDs on protected endpoints', async () => {
    await request(app.getHttpServer()).get('/api/pet').expect(401);
  });

  it('bootstraps players idempotently and reports pet ownership', async () => {
    const deviceId = '11111111-1111-4111-8111-111111111111';

    const first = await request(app.getHttpServer())
      .post('/api/players/bootstrap')
      .set('X-Device-Id', deviceId)
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/players/bootstrap')
      .set('X-Device-Id', deviceId)
      .expect(201);

    expect(first.body.id).toBe(deviceId);
    expect(first.body.hasPet).toBe(false);
    expect(second.body.id).toBe(deviceId);
  });

  it('supports adopt, read, duplicate protection, 404, and action throttling', async () => {
    const adoptedDeviceId = '22222222-2222-4222-8222-222222222222';
    const emptyDeviceId = '33333333-3333-4333-8333-333333333333';

    await request(app.getHttpServer())
      .post('/api/players/bootstrap')
      .set('X-Device-Id', adoptedDeviceId)
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/players/bootstrap')
      .set('X-Device-Id', emptyDeviceId)
      .expect(201);

    const adoption = await request(app.getHttpServer())
      .post('/api/pet')
      .set('X-Device-Id', adoptedDeviceId)
      .send({ name: 'Momo', species: 'catblob' })
      .expect(201);

    expect(adoption.body.name).toBe('Momo');
    expect(adoption.body.mood).toBe('content');

    await request(app.getHttpServer())
      .post('/api/pet')
      .set('X-Device-Id', adoptedDeviceId)
      .send({ name: 'Momo', species: 'catblob' })
      .expect(409);

    const fetched = await request(app.getHttpServer())
      .get('/api/pet')
      .set('X-Device-Id', adoptedDeviceId)
      .expect(200);

    expect(fetched.body.stats.hunger.value).toBeGreaterThanOrEqual(0);
    expect(fetched.body.stats.hunger.value).toBeLessThanOrEqual(80);

    await request(app.getHttpServer())
      .get('/api/pet')
      .set('X-Device-Id', emptyDeviceId)
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/pet/actions/feed')
      .set('X-Device-Id', adoptedDeviceId)
      .expect(201);

    const throttled = await request(app.getHttpServer())
      .post('/api/pet/actions/feed')
      .set('X-Device-Id', adoptedDeviceId)
      .expect(429);

    expect(throttled.body.message).toBe('Give them a second!');
  });
});
