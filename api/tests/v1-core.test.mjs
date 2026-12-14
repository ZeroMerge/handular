import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';

process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-32-chars';
process.env.EVOLUTION_API_KEY = 'test-evolution-secret';
process.env.TELEGRAM_WEBHOOK_SECRET = 'test-telegram-secret';

const { prisma } = await import('../dist/modules/common/prisma.js');
const { debouncerService } = await import('../dist/modules/debouncer/debouncer.service.js');
const { OtpService } = await import('../dist/modules/auth/otp.service.js');
const { emailService } = await import('../dist/modules/email/email.service.js');
const { requestRoutes } = await import('../dist/modules/requests/requests.routes.js');
const { webhookRoutes } = await import('../dist/modules/webhooks/webhooks.routes.js');
const { adminRoutes } = await import('../dist/modules/admin/admin.routes.js');

function buildTestApp() {
  const app = Fastify({ logger: false });
  app.register(fastifyJwt, { secret: process.env.JWT_SECRET });
  app.register(requestRoutes);
  app.register(webhookRoutes);
  app.register(adminRoutes);
  return app;
}

describe('Handular V1 Core Safeguards', () => {
  const originalSendOtpEmail = emailService.sendOtpEmail;

  beforeEach(() => {
    emailService.sendOtpEmail = async () => ({ sent: true });
  });

  afterEach(() => {
    emailService.sendOtpEmail = originalSendOtpEmail;
  });

  test('1. Debouncer processBatch links offers to real BuyerRequest and throws when none exists', async () => {
    const createdOffers = [];

    prisma.inboundBatch.findUnique = async () => ({
      id: 'batch-1',
      sellerId: 'seller-1',
      status: 'COLLECTING',
      rawMessages: ['MacBook Pro M1 16GB 512GB 92% ₦450,000'],
      rawPhotoUrls: [],
      rawAudioUrls: [],
      seller: { id: 'seller-1', whatsappNumber: '2348011112222', telegramHandle: null },
    });
    prisma.requestBroadcast.findFirst = async () => null;
    prisma.buyerRequest.findFirst = async () => ({
      id: 'req-real-1',
      publicToken: 'REQ-REAL123456',
      status: 'BROADCASTED',
    });
    prisma.offer.create = async ({ data }) => {
      const row = { id: 'offer-1', ...data };
      createdOffers.push(row);
      return row;
    };
    prisma.reviewTask.create = async ({ data }) => ({ id: 'rev-1', ...data });
    prisma.inboundBatch.update = async ({ data }) => ({ id: 'batch-1', ...data });
    prisma.buyerRequest.update = async ({ data }) => ({ id: 'req-real-1', ...data });

    const result = await debouncerService.processBatch('batch-1');
    assert.equal(result.success, true);
    assert.equal(createdOffers.length, 1);
    assert.equal(createdOffers[0].requestId, 'req-real-1');

    // Now simulate no matching BuyerRequest in DB -> must throw cleanly without demo data
    prisma.buyerRequest.findFirst = async () => null;
    prisma.requestBroadcast.findFirst = async () => null;
    await assert.rejects(
      () => debouncerService.processBatch('batch-1'),
      /No active buyer request found/
    );
  });

  test('2. Student ownership enforced on requests and deleted StaffProfile JWT returns 401', async () => {
    const app = buildTestApp();
    await app.ready();

    const studentAToken = app.jwt.sign({
      id: 'student-a',
      email: 'a@campus.edu',
      role: 'STUDENT',
    });
    const studentBToken = app.jwt.sign({
      id: 'student-b',
      email: 'b@campus.edu',
      role: 'STUDENT',
    });
    const deletedStaffToken = app.jwt.sign({
      id: 'staff-deleted',
      email: 'former@handular.com',
      role: 'STAFF',
    });

    prisma.buyerRequest.findUnique = async () => ({
      id: 'req-a',
      publicToken: 'REQ-STUDENT-A',
      studentId: 'student-a',
      buyerName: 'Student A',
      buyerPhone: '08012345678',
      category: 'LAPTOPS',
      targetSpecs: {},
      minBudget: 100000,
      maxBudget: 300000,
      status: 'BROADCASTED',
      offers: [],
      broadcasts: [],
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 3600_000),
    });

    // Unauthenticated -> 401
    const unauthRes = await app.inject({ method: 'GET', url: '/api/v1/requests/REQ-STUDENT-A' });
    assert.equal(unauthRes.statusCode, 401);

    // Different student -> 403
    const wrongOwnerRes = await app.inject({
      method: 'GET',
      url: '/api/v1/requests/REQ-STUDENT-A',
      headers: { authorization: `Bearer ${studentBToken}` },
    });
    assert.equal(wrongOwnerRes.statusCode, 403);

    // Owner -> 200
    const ownerRes = await app.inject({
      method: 'GET',
      url: '/api/v1/requests/REQ-STUDENT-A',
      headers: { authorization: `Bearer ${studentAToken}` },
    });
    assert.equal(ownerRes.statusCode, 200);

    // Removed staff member -> 401
    prisma.staffProfile.findUnique = async () => null;
    const deletedStaffRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/metrics',
      headers: { authorization: `Bearer ${deletedStaffToken}` },
    });
    assert.equal(deletedStaffRes.statusCode, 401);

    await app.close();
  });

  test('3. OTP guardrails enforce 60s cooldown, max 5 attempts, and expiry', async () => {
    // 60s cooldown check
    prisma.studentUser.findUnique = async () => null;
    prisma.otpCode.findFirst = async () => ({
      id: 'otp-recent',
      email: 'student@campus.edu',
      purpose: 'SIGNUP',
      createdAt: new Date(), // just created (< 60s)
      expiresAt: new Date(Date.now() + 600_000),
      consumedAt: null,
    });
    await assert.rejects(
      () =>
        OtpService.sendSignupOtp({
          email: 'student@campus.edu',
          fullName: 'Test Student',
          password: 'password123',
        }),
      (err) => err.statusCode === 429
    );

    // Wrong code increments attempts
    const correctHash = crypto.createHash('sha256').update('123456').digest('hex');
    let updatedAttempts = 0;
    prisma.otpCode.findFirst = async () => ({
      id: 'otp-1',
      email: 'student@campus.edu',
      purpose: 'SIGNUP',
      codeHash: correctHash,
      attempts: 2,
      expiresAt: new Date(Date.now() + 300_000),
      consumedAt: null,
      metadata: {},
    });
    prisma.otpCode.update = async ({ data }) => {
      updatedAttempts = data.attempts;
      return { id: 'otp-1', attempts: updatedAttempts };
    };
    await assert.rejects(
      () => OtpService.verifySignupOtp('student@campus.edu', '000000'),
      (err) => err.statusCode === 400
    );
    assert.deepEqual(updatedAttempts, { increment: 1 });

    // 6th attempt (>= 5) blocked with 429
    prisma.otpCode.findFirst = async () => ({
      id: 'otp-2',
      email: 'student@campus.edu',
      purpose: 'SIGNUP',
      codeHash: correctHash,
      attempts: 5,
      expiresAt: new Date(Date.now() + 300_000),
      consumedAt: null,
      metadata: {},
    });
    await assert.rejects(
      () => OtpService.verifySignupOtp('student@campus.edu', '123456'),
      (err) => err.statusCode === 429
    );

    // Expired OTP rejected with 400
    prisma.otpCode.findFirst = async () => ({
      id: 'otp-3',
      email: 'student@campus.edu',
      purpose: 'SIGNUP',
      codeHash: correctHash,
      attempts: 0,
      expiresAt: new Date(Date.now() - 10_000),
      consumedAt: null,
      metadata: {},
    });
    await assert.rejects(
      () => OtpService.verifySignupOtp('student@campus.edu', '123456'),
      (err) => err.statusCode === 400
    );
  });

  test('4. Webhooks reject missing or invalid secrets with 401', async () => {
    const app = buildTestApp();
    await app.ready();

    const waNoSecret = await app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/whatsapp',
      payload: { data: {} },
    });
    assert.equal(waNoSecret.statusCode, 401);

    const waWrongSecret = await app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/whatsapp',
      headers: { apikey: 'wrong-key' },
      payload: { data: {} },
    });
    assert.equal(waWrongSecret.statusCode, 401);

    const tgNoSecret = await app.inject({
      method: 'POST',
      url: '/webhooks/telegram',
      payload: { message: {} },
    });
    assert.equal(tgNoSecret.statusCode, 401);

    const tgWrongSecret = await app.inject({
      method: 'POST',
      url: '/webhooks/telegram',
      headers: { 'x-telegram-bot-api-secret-token': 'wrong-tg-key' },
      payload: { message: {} },
    });
    assert.equal(tgWrongSecret.statusCode, 401);

    await app.close();
  });

  test('5. Deal completion requires matching 4-digit student pickupPin', async () => {
    const app = buildTestApp();
    await app.ready();

    const adminToken = app.jwt.sign({
      id: 'staff-1',
      email: 'admin@handular.com',
      role: 'ADMIN',
    });

    prisma.staffProfile.findUnique = async () => ({
      id: 'staff-1',
      email: 'admin@handular.com',
      fullName: 'Admin User',
      role: 'ADMIN',
    });
    prisma.dealOutcome.findUnique = async () => ({
      id: 'deal-1',
      offerId: 'offer-1',
      status: 'INSPECTION',
      offer: {
        id: 'offer-1',
        sellerId: 'seller-1',
        requestId: 'req-1',
        request: { id: 'req-1', trackingCode: 'HND-4829' },
      },
    });
    prisma.dealOutcome.update = async ({ data }) => ({
      id: 'deal-1',
      offerId: 'offer-1',
      ...data,
    });
    prisma.$transaction = async (ops) => Promise.all(ops);
    prisma.buyerRequest.update = async () => ({ id: 'req-1', status: 'CLOSED_WON' });
    prisma.seller.update = async () => ({ id: 'seller-1', completedDeals: 1 });

    // Missing or wrong PIN -> 400
    const badPinRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/deals/deal-1/stage',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { stage: 'SUCCESSFUL', pickupPin: '0000' },
    });
    assert.equal(badPinRes.statusCode, 400);

    // Matching PIN -> 200
    const goodPinRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/deals/deal-1/stage',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { stage: 'SUCCESSFUL', pickupPin: '4829' },
    });
    assert.equal(goodPinRes.statusCode, 200);

    await app.close();
  });
});
