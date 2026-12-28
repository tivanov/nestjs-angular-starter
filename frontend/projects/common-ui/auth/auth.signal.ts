import { Signal, signal } from '@angular/core';
import { LoginResponseDto, UserDto } from '@app/contracts';

export interface ISessionState {
  isAuthenticated: boolean;
  token?: string;
  refreshToken?: string;
  expirationDate?: string;
  user?: UserDto;
}

const localStorageKey = 'app_sessionState';

// Tokens are stored in localStorage for this starter. Production apps with
// strict XSS requirements should consider httpOnly cookie-based sessions instead.

const blankState: ISessionState = {
  isAuthenticated: false,
};

let initialState = blankState;

const stateFromStorage = localStorage.getItem(localStorageKey);
if (stateFromStorage) {
  initialState = JSON.parse(stateFromStorage);
}

const writableSignal = signal<ISessionState>({ ...initialState });

export const AuthSignal: Signal<ISessionState> = writableSignal.asReadonly();

export const updateAuth = (newSessionState: ISessionState) => {
  const copyOf = { ...newSessionState };
  writableSignal.set(copyOf);
  localStorage.setItem(localStorageKey, JSON.stringify(newSessionState));
};

let sessionVersion = 0;

export const getSessionVersion = () => sessionVersion;

export const logOut = () => {
  sessionVersion++;
  updateAuth(blankState);
};

export const logIn = (response: LoginResponseDto) => {
  sessionVersion++;
  updateAuth({ ...response, isAuthenticated: true });
};

export const refreshUser = (user: UserDto) => {
  updateAuth({ ...AuthSignal(), user });
};
