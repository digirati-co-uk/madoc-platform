export interface TwoFactorSession {
  authenticatedAt: number;
  expiresAt: number;
  restricted?: boolean;
  generation?: string;
  factorVersion?: string;
  verifiedAt?: number;
}

export type TwoFactorNotice = 'enrol' | 'configured' | 'available';

export const TWO_FACTOR_POLICY_SECTION_ID = 'installation-policy';
