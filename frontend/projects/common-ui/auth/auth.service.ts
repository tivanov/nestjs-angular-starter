import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import {
  LoginCommand,
  LoginResponseDto,
  RefreshResponseDto,
} from '@app/contracts';
import {
  catchError,
  finalize,
  Observable,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';
import { EnvironmentService } from '../services/environment.service';
import {
  AuthSignal,
  getSessionVersion,
  logOut,
  updateAuth,
} from './auth.signal';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly env = inject(EnvironmentService);

  private readonly router = inject(Router);

  private pendingRefresh?: {
    sessionVersion: number;
    refreshToken: string;
    result: Observable<RefreshResponseDto>;
  };

  login(credentials: LoginCommand): Observable<LoginResponseDto> {
    return this.http.post<LoginResponseDto>(
      `${this.env.apiUrl}/auth/login`,
      credentials
    );
  }

  refresh(refreshToken: string): Observable<RefreshResponseDto> {
    const sessionVersion = getSessionVersion();
    const pending = this.pendingRefresh;
    if (
      pending?.sessionVersion === sessionVersion &&
      pending.refreshToken === refreshToken
    ) {
      return pending.result;
    }

    const isCurrentSession = () =>
      getSessionVersion() === sessionVersion &&
      AuthSignal().refreshToken === refreshToken;

    const result: Observable<RefreshResponseDto> = this.http
      .post<RefreshResponseDto>(`${this.env.apiUrl}/auth/refresh`, null, {
        headers: { 'X-Auth-Refresh-Token': refreshToken },
      })
      .pipe(
        tap((response) => {
          if (isCurrentSession()) {
            updateAuth({ ...AuthSignal(), ...response });
          }
        }),
        catchError((error: unknown) => {
          if (
            isCurrentSession() &&
            error instanceof HttpErrorResponse &&
            error.status === 401
          ) {
            logOut();
            void this.router.navigate(['/auth/login']);
          }

          return throwError(() => error);
        }),
        finalize(() => {
          if (this.pendingRefresh?.result === result) {
            this.pendingRefresh = undefined;
          }
        }),
        // A refresh can rotate the server-side token after the initiating request is cancelled.
        shareReplay({ bufferSize: 1, refCount: false })
      );

    this.pendingRefresh = { sessionVersion, refreshToken, result };
    return result;
  }
}
