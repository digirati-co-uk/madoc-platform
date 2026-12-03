// Small auth server for validating tokens.
import { createServer, RequestListener, ServerResponse } from 'http';
import { verifySignedToken } from './utility/verify-signed-token';
import { waitForRSA } from './utility/rsa-key-pair';
import { config } from './config';
import { createPostgresPool } from './database/create-postgres-pool';
import { isCurrentTwoFactorSession } from './utility/two-factor-session';

const host = '0.0.0.0';
const port = 3001;
const pool = createPostgresPool(
  typeof config.postgres === 'string'
    ? config.postgres
    : {
        ...config.postgres,
        postgres_pool_size: 4,
      }
);

function errorResponse(res: ServerResponse) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
  });
  res.write('{"error": "invalid token"}');
  res.end();
}

const requestListener: RequestListener = (req, res) => {
  void (async () => {
    if (req.method !== 'POST') {
      res.writeHead(404);
      res.end();
      return;
    }

    const header = req.headers.authorization;
    if (!header) {
      return errorResponse(res);
    }

    const parts = (header || '').split(' ');

    if (parts.length !== 2) {
      return errorResponse(res);
    }

    const scheme = parts[0];
    const token = parts[1];

    if (!/^Bearer$/i.test(scheme)) {
      return errorResponse(res);
    }

    const verified = await verifySignedToken(token);

    if (!verified || verified.payload.two_factor?.restricted || !(await isCurrentTwoFactorSession(pool, verified))) {
      return errorResponse(res);
    }

    // A human authorization can be revoked by enrolment, recovery, or factor removal.
    if (!verified.payload.service) res.setHeader('Cache-Control', 'no-store');
    res.writeHead(200);
    res.end();
  })().catch(() => errorResponse(res));
};

const server = createServer(requestListener);

waitForRSA()
  .then(() => {
    server.listen(port, host, () => {
      console.log(`Auth server is running on http://${host}:${port}`);
    });
  })
  .catch(error => {
    console.error(error);
    process.exit(1);
  });
