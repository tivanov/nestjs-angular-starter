import type { ISessionState } from '../../projects/common-ui/auth/auth.signal';

/** Stores a session where auth.signal.ts reads it. Call before the app's scripts run. */
export function storeSession(win: Window, session: ISessionState): void {
  win.localStorage.setItem('app_sessionState', JSON.stringify(session));
}
