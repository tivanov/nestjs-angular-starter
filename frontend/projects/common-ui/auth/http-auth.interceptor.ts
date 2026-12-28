import { DOCUMENT } from '@angular/common';
import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { EnvironmentService } from '../services/environment.service';
import { AuthService } from './auth.service';
import { AuthSignal, getSessionVersion } from './auth.signal';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = AuthSignal();
  const apiUrl = inject(EnvironmentService).apiUrl;
  const baseUrl = inject(DOCUMENT).baseURI;
  if (
    !session.token ||
    !apiUrl ||
    !isAuthenticatedApiUrl(request.url, apiUrl, baseUrl)
  ) {
    return next(request);
  }

  const auth = inject(AuthService);
  const sessionVersion = getSessionVersion();
  return next(withToken(request, session.token)).pipe(
    catchError((error: unknown) => {
      const current = AuthSignal();
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        getSessionVersion() !== sessionVersion ||
        !current.token
      ) {
        return throwError(() => error);
      }

      if (
        current.token !== session.token ||
        current.refreshToken !== session.refreshToken
      ) {
        return next(withToken(request, current.token));
      }

      if (!current.refreshToken) {
        return throwError(() => error);
      }

      return auth.refresh(current.refreshToken).pipe(
        switchMap(() => {
          const token = AuthSignal().token;
          if (getSessionVersion() !== sessionVersion || !token) {
            return throwError(() => error);
          }

          return next(withToken(request, token));
        })
      );
    })
  );
};

function withToken(request: HttpRequest<unknown>, token: string) {
  return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

function isAuthenticatedApiUrl(
  requestUrl: string,
  apiUrl: string,
  baseUrl: string
): boolean {
  try {
    const api = new URL(apiUrl, baseUrl);
    const request = new URL(requestUrl, baseUrl);
    const apiPath = api.pathname.replace(/\/+$/, '');
    const path = request.pathname.replace(/\/+$/, '');

    return (
      request.origin === api.origin &&
      (path === apiPath || path.startsWith(`${apiPath}/`)) &&
      path !== `${apiPath}/auth/login` &&
      path !== `${apiPath}/auth/refresh`
    );
  } catch {
    return false;
  }
}
