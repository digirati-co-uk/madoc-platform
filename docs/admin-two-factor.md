# Two-factor authentication for Madoc admins

Madoc site admins and global admins can open **Account security** from their profile. After signing in, select **Set up authenticator**, scan the QR code or copy the setup key, then enter the current six-digit code. Use **Copy recovery codes** or select the text to save all of the codes somewhere secure. Madoc shows the codes once, immediately after enrolment. Future sign-ins require an authenticator or recovery code.

The admin **Users** and **Site permissions** pages show who has enabled two-factor authentication. Open **Two-factor authentication policy** from the **Users** page to find the installation policy. An enrolled global admin can select **Require 2FA for admins** within 15 minutes of verifying their authenticator. This applies across the installation. Unenrolled admins see an enrolment banner during their current session. Their next sign-in opens **Account security** with admin access paused until they enrol. A global admin with a recently verified authenticator can make enrolment optional again.

One recovery code restores access to **Account security** and starts a fresh enrolment. Recovery revokes the old authenticator, its remaining recovery codes, and existing sessions. When enrolment is optional, an enrolled admin can also remove their authenticator using a current code.

## Deployment

Set `MADOC_TWO_FACTOR_KEY` to a persistent base64-encoded 32-byte key before enabling enrolment. For example, generate the key with `openssl rand -base64 32` and store it in your deployment’s secret manager. Use the same key on every Madoc replica. Keep a secure backup alongside the database backup. Existing authenticator records depend on this key. Treat QR codes, manual setup keys, and recovery codes as credentials.

Deploy the database migration and update the Madoc server, auth process, and gateway together. The auth process uses the Madoc database connection to check whether a human session is still valid. The gateway bypasses its authentication cache for human sessions. Use HTTPS in production.

Move integrations that use a human global admin’s API key to a dedicated automated account before enabling the policy. API keys can no longer mint tokens for human global admins once the installation requires enrolment or that account has enrolled in 2FA. Designated automated accounts and service tokens remain available for integrations.

## Recovery by an installation operator

When an admin loses both their authenticator and recovery codes, a trusted installation operator should verify their identity through the organisation’s recovery process. From a privileged database session on the Madoc schema, use a transaction to set that account’s `user_two_factor.secret` to `NULL`, its `version` to a newly generated UUID, its `last_step` to `0`, its `recovery_hashes` to an empty array, and its `reenrolment_required` to `true`. Remove the account’s rows from `two_factor_challenge` and `two_factor_attempt`, then add an `operator-reset` entry with the affected account ID in `two_factor_audit`. Retain the factor row so the new version invalidates existing sessions. Keep the installation policy in place. The admin must then sign in and enrol a replacement authenticator.

## Focused verification

Run the unit tests with `pnpm test --runInBand __tests__/utility/admin-two-factor.test.ts` from `services/madoc-ts`. To exercise the PostgreSQL transitions, set `MADOC_2FA_TEST_DATABASE_URL` to a disposable database with the Madoc migration applied and run `pnpm test --runInBand __tests__/repository/admin-two-factor.integration.test.ts`. The integration test changes the installation policy and creates temporary users, so use an isolated database.
