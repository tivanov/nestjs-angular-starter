import { inject } from '@angular/core';
import { UserRoleEnum } from '@app/contracts';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  UrlTree,
} from '@angular/router';
import { AuthSignal, logOut } from './auth.signal';

/**
 * Allows the route when the user's role is listed in `route.data.roles`.
 * Otherwise redirects instead of cancelling, which would leave a blank page:
 * managers go to the dashboard, any other role is signed out to the login page.
 */
export const hasRole: CanActivateFn = (
  route: ActivatedRouteSnapshot,
): boolean | UrlTree => {
  const router = inject(Router);

  if (!AuthSignal().isAuthenticated) {
    return router.createUrlTree(['/auth/login']);
  }

  const requiredRoles: string[] | undefined = route.data['roles'];
  if (!requiredRoles || requiredRoles.length === 0) {
    return true;
  }

  const role = AuthSignal().user.role;
  if (requiredRoles.includes(role)) {
    return true;
  }

  if (role === UserRoleEnum.Manager) {
    return router.createUrlTree(['/dashboard']);
  }

  logOut();
  return router.createUrlTree(['/auth/login']);
};
