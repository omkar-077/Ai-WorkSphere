import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticateCredentials, loginSchema } from '../services/loginService.js';

const userFixture = {
  _id: 'user-1',
  email: 'person@example.com',
  passwordHash: 'stored-hash',
  isActive: true,
};

test('login validation trims and normalizes email and rejects missing credentials', () => {
  assert.deepEqual(
    loginSchema.parse({ email: '  PERSON@EXAMPLE.COM ', password: 'secret' }),
    { email: 'person@example.com', password: 'secret' }
  );
  assert.equal(loginSchema.safeParse({ email: 'not-an-email', password: 'secret' }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'person@example.com', password: '' }).success, false);
});

test('valid credentials return the active user', async () => {
  const calls = [];
  const user = await authenticateCredentials({
    email: userFixture.email,
    password: 'correct-password',
    findUser: async (email) => {
      calls.push(['find', email]);
      return userFixture;
    },
    comparePassword: async (password, hash) => {
      calls.push(['compare', password, hash]);
      return true;
    },
  });

  assert.equal(user, userFixture);
  assert.deepEqual(calls, [
    ['find', userFixture.email],
    ['compare', 'correct-password', userFixture.passwordHash],
  ]);
});

test('unknown user and wrong password use the same authentication error', async () => {
  const cases = [
    {
      findUser: async () => null,
      comparePassword: async () => assert.fail('Password should not be checked for an unknown user'),
    },
    {
      findUser: async () => userFixture,
      comparePassword: async () => false,
    },
  ];

  for (const dependencies of cases) {
    await assert.rejects(
      authenticateCredentials({
        email: userFixture.email,
        password: 'wrong-password',
        ...dependencies,
      }),
      (error) => error.statusCode === 401 && error.message === 'Invalid email or password.'
    );
  }
});

test('inactive account is denied after valid password verification', async () => {
  await assert.rejects(
    authenticateCredentials({
      email: userFixture.email,
      password: 'correct-password',
      findUser: async () => ({ ...userFixture, isActive: false }),
      comparePassword: async () => true,
    }),
    (error) => error.statusCode === 403 && error.message.includes('deactivated')
  );
});
