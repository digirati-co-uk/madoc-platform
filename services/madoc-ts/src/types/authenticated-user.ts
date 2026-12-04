import type { TwoFactorSession } from './two-factor';
export type AuthenticatedUser = {
  twoFactor?: TwoFactorSession;
  name: string;
  id: number;
  sites: Array<{ id: number; slug: string; title: string; role: string }>;
  role: string;
};
