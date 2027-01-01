import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { CountryScopeGuard } from './country-scope.guard';

describe('CountryScopeGuard', () => {
  const prisma = {
    adminUser: { findUnique: jest.fn() },
  };
  let guard: CountryScopeGuard;

  const contextFor = (user: any, request: Record<string, any> = {}) => ({
    switchToHttp: () => ({
      getRequest: () => ({ ...request, user }),
    }),
  } as unknown as ExecutionContext);

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new CountryScopeGuard(prisma as any);
  });

  it('allows super admins without loading country scopes', async () => {
    await expect(guard.canActivate(contextFor({ id: 'root', roles: ['super_admin'] }))).resolves.toBe(true);
    expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
  });

  it('attaches assigned countries for country admins', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      adminStatus: 'active',
      countryScopes: [{ countryId: 'tz-id' }, { countryId: 'ke-id' }],
    });
    const req: any = { params: {}, query: {}, body: {} };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ ...req, user: { id: 'country-user', roles: ['country_admin'] } }) }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    // The request object supplied by the execution context receives the allowed scope.
    const request = (ctx.switchToHttp().getRequest() as any);
    expect(request.allowedCountryIds).toEqual(['tz-id', 'ke-id']);
  });

  it('rejects a country outside the assigned scope', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      adminStatus: 'active',
      countryScopes: [{ countryId: 'tz-id' }],
    });
    await expect(guard.canActivate(contextFor(
      { id: 'country-user', roles: ['country_admin'] },
      { params: { countryId: 'ke-id' } },
    ))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects inactive or unprovisioned country admins', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      adminStatus: 'suspended',
      countryScopes: [{ countryId: 'tz-id' }],
    });
    await expect(guard.canActivate(contextFor(
      { id: 'country-user', roles: ['country_admin'] },
    ))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects country admins without assigned countries', async () => {
    prisma.adminUser.findUnique.mockResolvedValue({
      adminStatus: 'active',
      countryScopes: [],
    });
    await expect(guard.canActivate(contextFor(
      { id: 'country-user', roles: ['country_admin'] },
    ))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
