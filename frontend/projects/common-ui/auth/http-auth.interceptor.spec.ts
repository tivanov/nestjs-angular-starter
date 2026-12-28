import {
  provideHttpClient,
  withInterceptors,
  HttpClient,
} from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { UserRoleEnum } from '@app/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnvironmentService } from '../services/environment.service';
import { AuthSignal, logIn, logOut } from './auth.signal';
import { authInterceptor } from './http-auth.interceptor';

const apiUrl = 'https://api.example.test/v1';
const firstUrl = `${apiUrl}/first`;
const secondUrl = `${apiUrl}/second`;
const refreshUrl = `${apiUrl}/auth/refresh`;
const expirationDate = '2026-12-30T00:00:00.000Z';
const inputLogin = {
  token: 'initial-access',
  refreshToken: 'initial-refresh',
  expirationDate,
  user: { id: '1', createdAt: '2026-12-01', role: UserRoleEnum.Admin },
};
const rotated = {
  token: 'rotated-access',
  refreshToken: 'rotated-refresh',
  expirationDate: '2026-12-31T00:00:00.000Z',
};
const newLogin = {
  ...inputLogin,
  token: 'new-access',
  refreshToken: 'new-refresh',
};

function rejectUnauthorized(request: TestRequest) {
  request.flush(null, { status: 401, statusText: 'Unauthorized' });
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let requests: HttpTestingController;
  const mockNavigate = vi.fn();
  const mockError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: EnvironmentService, useValue: { apiUrl } },
        { provide: Router, useValue: { navigate: mockNavigate } },
      ],
    });
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
    logIn(inputLogin);
  });

  afterEach(() => {
    logOut();
    requests.verify();
  });

  it('shares one refresh across concurrent 401s and persists both rotated tokens', () => {
    http.get(firstUrl).subscribe({ error: mockError });
    http.get(secondUrl).subscribe({ error: mockError });
    const first = requests.expectOne(firstUrl);
    const second = requests.expectOne(secondUrl);
    expect(first.request.headers.get('Authorization')).toBe(
      'Bearer initial-access'
    );

    rejectUnauthorized(first);
    rejectUnauthorized(second);

    const refresh = requests.expectOne(refreshUrl);
    expect(refresh.request.headers.get('X-Auth-Refresh-Token')).toBe(
      'initial-refresh'
    );
    refresh.flush(rotated);

    const firstRetry = requests.expectOne(firstUrl);
    const secondRetry = requests.expectOne(secondUrl);
    expect(firstRetry.request.headers.get('Authorization')).toBe(
      'Bearer rotated-access'
    );
    expect(secondRetry.request.headers.get('Authorization')).toBe(
      'Bearer rotated-access'
    );
    firstRetry.flush({});
    secondRetry.flush({});
    expect(AuthSignal()).toMatchObject({ ...rotated, user: inputLogin.user });
    expect(JSON.parse(localStorage.getItem('app_sessionState')!)).toMatchObject(
      rotated
    );

    http.get(firstUrl).subscribe({ error: mockError });
    rejectUnauthorized(requests.expectOne(firstUrl));
    const nextRefresh = requests.expectOne(refreshUrl);
    expect(nextRefresh.request.headers.get('X-Auth-Refresh-Token')).toBe(
      'rotated-refresh'
    );
    nextRefresh.flush({
      ...rotated,
      token: 'later-access',
      refreshToken: 'later-refresh',
    });
    requests.expectOne(firstUrl).flush({});
  });

  it('retries a delayed 401 with the latest token from the same session', () => {
    http.get(firstUrl).subscribe({ error: mockError });
    http.get(secondUrl).subscribe({ error: mockError });
    const first = requests.expectOne(firstUrl);
    const second = requests.expectOne(secondUrl);
    rejectUnauthorized(first);
    requests.expectOne(refreshUrl).flush(rotated);
    requests.expectOne(firstUrl).flush({});

    rejectUnauthorized(second);

    requests.expectNone(refreshUrl);
    const retry = requests.expectOne(secondUrl);
    expect(retry.request.headers.get('Authorization')).toBe(
      'Bearer rotated-access'
    );
    retry.flush({});
  });

  it('ignores a stale 401 for a request sent before a new login', () => {
    http.get(firstUrl).subscribe({ error: mockError });
    const first = requests.expectOne(firstUrl);
    logIn(newLogin);

    rejectUnauthorized(first);

    requests.expectNone(refreshUrl);
    requests.expectNone(firstUrl);
    expect(mockError).toHaveBeenCalledOnce();
    expect(AuthSignal()).toMatchObject(newLogin);
  });

  it.each([true, false])(
    'keeps a new login when an earlier refresh returns success=%s',
    (success) => {
      http.get(firstUrl).subscribe({ error: mockError });
      rejectUnauthorized(requests.expectOne(firstUrl));
      const refresh = requests.expectOne(refreshUrl);
      logIn(newLogin);

      if (success) {
        refresh.flush(rotated);
      } else {
        rejectUnauthorized(refresh);
      }

      expect(AuthSignal()).toMatchObject(newLogin);
      expect(mockNavigate).not.toHaveBeenCalled();
      requests.expectNone(firstUrl);
    }
  );

  it('signs out the current session once when its shared refresh is rejected', () => {
    http.get(firstUrl).subscribe({ error: mockError });
    http.get(secondUrl).subscribe({ error: mockError });
    rejectUnauthorized(requests.expectOne(firstUrl));
    rejectUnauthorized(requests.expectOne(secondUrl));

    rejectUnauthorized(requests.expectOne(refreshUrl));

    expect(AuthSignal().isAuthenticated).toBe(false);
    expect(mockNavigate).toHaveBeenCalledExactlyOnceWith(['/auth/login']);
  });

  it('propagates a retry failure without signing out', () => {
    http.get(firstUrl).subscribe({ error: mockError });
    rejectUnauthorized(requests.expectOne(firstUrl));
    requests.expectOne(refreshUrl).flush(rotated);

    rejectUnauthorized(requests.expectOne(firstUrl));

    expect(AuthSignal()).toMatchObject({
      isAuthenticated: true,
      token: rotated.token,
    });
    expect(mockError).toHaveBeenCalledOnce();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it.each([
    'https://other.example.test/auth/refresh',
    `${apiUrl}-other/data`,
    `${apiUrl}/auth/login`,
  ])('leaves an unrelated or login request untouched at %s', (url) => {
    http.post(url, {}).subscribe({ error: mockError });
    const request = requests.expectOne(url);

    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(request.request.headers.has('X-Auth-Refresh-Token')).toBe(false);
    rejectUnauthorized(request);

    requests.expectNone(refreshUrl);
    expect(mockError).toHaveBeenCalledOnce();
  });
});
