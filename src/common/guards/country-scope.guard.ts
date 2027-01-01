import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

/**
 * Enforces country-level access control for admin endpoints.
 * Per Section 32: Country admins can only access data within
 * their assigned countries. Super admins have global access.
 *
 * Attach only to endpoints whose services apply req.allowedCountryIds to every
 * list, aggregate, read and mutation query. Explicit country IDs in route/query/body
 * are also checked here. Resource ownership must still be checked in the service.
 */
@Injectable()
export class CountryScopeGuard implements CanActivate {
  private readonly logger = new Logger(CountryScopeGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user) throw new ForbiddenException('Not authenticated');

    // Super admins bypass country scope
    if (user.roles?.includes('super_admin')) return true;

    // Non-admin users can't reach admin endpoints anyway
    if (!user.roles?.includes('country_admin')) return true;

    // Get this admin's country scopes
    const adminUser = await this.prisma.adminUser.findUnique({
      where: { userId: user.id },
      include: { countryScopes: true },
    });
    if (!adminUser || adminUser.adminStatus !== 'active') throw new ForbiddenException('Admin account is inactive or not provisioned');
    const allowedCountryIds = adminUser.countryScopes.map((c) => c.countryId);
    if (allowedCountryIds.length === 0) {
      throw new ForbiddenException('No country access assigned');
    }

    // Try to infer target country from request
    const targetCountryId =
      req.params?.countryId ||
      req.query?.countryId ||
      req.body?.countryId;

    if (targetCountryId) {
      if (!allowedCountryIds.includes(targetCountryId)) {
        this.logger.warn(
          `Admin ${user.id} attempted access to country ${targetCountryId} (allowed: ${allowedCountryIds.join(',')})`,
        );
        throw new ForbiddenException('Country access denied');
      }
    }

    // Attach allowed country IDs to request for downstream use
    req.allowedCountryIds = allowedCountryIds;
    return true;
  }
}
