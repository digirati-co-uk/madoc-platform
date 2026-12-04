import { TokenReturn } from './verify-signed-token';
import { ApplicationState } from '../types/application-state';

export function parseJWT(
  token: TokenReturn,
  asUser?: { userId?: number; siteId?: number; userName?: string }
): ApplicationState['jwt'] {
  const { sub, iss, scope, name } = token.payload;
  if (typeof sub !== 'string' || typeof iss !== 'string' || typeof scope !== 'string' || typeof name !== 'string') {
    return;
  }

  const gateway = iss === 'urn:madoc:gateway';

  const isService = !!token.payload.service;

  return {
    token: token.token,
    twoFactor: isService ? undefined : token.payload.two_factor,
    user: {
      id: isService && asUser ? asUser.userId : Number(sub.split('urn:madoc:user:')[1]),
      service: isService,
      serviceId: isService ? sub.split('urn:madoc:service:')[1] : undefined,
      name: isService && asUser && asUser.userName ? asUser.userName : name,
    },
    site: {
      gateway,
      id: gateway
        ? isService && asUser && asUser.siteId
          ? asUser.siteId
          : 0
        : Number(iss.split('urn:madoc:site:')[1]),
      name: token.payload.iss_name ?? '',
    },
    scope: scope.split(' ').filter(e => e),
    context: [iss],
  };
}
