import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginResponse, User } from '../models/user.model';

const STORAGE_KEY = 'spicehub-admin.session';
/** Admin tokens are valid for 12h on the server. */
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AdminSession {
  token: string;
  user: User;
  /** Epoch millis after which the session is considered expired. */
  expiresAt: number;
}

export class NotAdminError extends Error {
  constructor() {
    super('This account does not have admin access.');
    this.name = 'NotAdminError';
  }
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  readonly loginUrl = `${environment.apiUrl}/api/users/login`;

  private readonly session = signal<AdminSession | null>(this.readStoredSession());

  readonly currentAdmin = computed(() => this.session()?.user ?? null);

  constructor(private http: HttpClient) {}

  /**
   * Logs in with phone number + password. Only ADMIN accounts are accepted;
   * for any other role the token is discarded and a NotAdminError is thrown.
   */
  login(phonenumber: string, password: string): Observable<User> {
    return this.http.post<LoginResponse>(this.loginUrl, { phonenumber, password }).pipe(
      map((res) => {
        const { token, ...user } = res ?? ({} as LoginResponse);
        if (!token) {
          throw new Error('Login response did not include a token.');
        }
        if ((user.role ?? '').toUpperCase() !== 'ADMIN') {
          this.clearSession();
          throw new NotAdminError();
        }
        const session: AdminSession = {
          token,
          user: user as User,
          expiresAt: this.tokenExpiry(token) ?? Date.now() + SESSION_TTL_MS,
        };
        this.persist(session);
        return session.user;
      })
    );
  }

  logout(): void {
    this.clearSession();
  }

  /** Returns the bearer token if the session is present and not expired. */
  getToken(): string | null {
    const s = this.session();
    if (!s) return null;
    if (Date.now() >= s.expiresAt) {
      this.clearSession();
      return null;
    }
    return s.token;
  }

  isAuthenticated(): boolean {
    return this.getToken() !== null;
  }

  private persist(session: AdminSession): void {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage unavailable (private mode / quota): keep the in-memory session only.
    }
    this.session.set(session);
  }

  private clearSession(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    this.session.set(null);
  }

  private readStoredSession(): AdminSession | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      if (
        !parsed ||
        typeof parsed.token !== 'string' ||
        typeof parsed.expiresAt !== 'number' ||
        Date.now() >= parsed.expiresAt ||
        (parsed.user?.role ?? '').toUpperCase() !== 'ADMIN'
      ) {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  /** If the token is a JWT with an `exp` claim, use it; otherwise fall back to the 12h TTL. */
  private tokenExpiry(token: string): number | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=')));
      return typeof payload?.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
      return null;
    }
  }
}

