import { adminFrontend } from '../../src/routes/frontend/admin-frontend';
import { loginPage } from '../../src/routes/user/login';

jest.mock('../../src/frontend/admin/server', () => ({ render: jest.fn() }));
jest.mock('../../src/middleware/i18n/i18next.server', () => ({ createBackend: jest.fn() }));
jest.mock('../../src/routes/frontend/account-frontend', () => ({ accountFrontend: jest.fn() }));
jest.mock('../../src/routes/frontend/site-frontend', () => ({ siteFrontend: jest.fn() }));
jest.mock('../../src/middleware/site-state', () => ({ siteState: jest.fn() }));

const jwt = { site: { id: 1 }, user: { id: 2 }, scope: ['site.admin'] };

test('admin pages redirect if the signed session refers to a missing user', async () => {
  const context = {
    params: { slug: 'default' },
    state: { jwt, site: { id: 1 } },
    response: { redirect: jest.fn(), status: 200 },
    siteManager: { getUserFromJwt: jest.fn().mockResolvedValue(undefined) },
    cookies: {},
  };

  await adminFrontend(context as unknown as Parameters<typeof adminFrontend>[0], jest.fn());

  expect(context.response.status).toBe(307);
  expect(context.response.redirect).toHaveBeenCalledWith('/s/default');
});

test('a stale session does not stop a new password login', async () => {
  const requestBody = { email: 'user@example.test', password: 'test password' };
  const user = { id: 3, role: 'global_admin', name: 'Active admin' };
  const context = {
    params: { slug: 'default' },
    path: '/s/default/login',
    query: { redirect: '/s/default/admin' },
    request: { method: 'POST' },
    requestBody,
    externalConfig: { cookieName: 'madoc' },
    state: { jwt, authenticatedUser: undefined },
    response: { redirect: jest.fn() },
    siteManager: {
      getUserFromJwt: jest.fn().mockResolvedValue(undefined),
      verifyLogin: jest.fn().mockResolvedValue({ user, sites: [] }),
    },
    cookies: { set: jest.fn() },
  };

  await loginPage(context as unknown as Parameters<typeof loginPage>[0], jest.fn());

  expect(context.cookies.set).toHaveBeenCalledWith(
    'madoc/default',
    '',
    expect.objectContaining({ path: '/s/default', signed: true, expires: new Date(0) })
  );
  expect(context.state.jwt).toBeUndefined();
  expect(context.siteManager.verifyLogin).toHaveBeenCalledWith(requestBody.email, requestBody.password);
  expect(context.state.authenticatedUser).toEqual({ ...user, sites: [] });
  expect(context.response.redirect).toHaveBeenCalledWith('/s/default/admin');
});
