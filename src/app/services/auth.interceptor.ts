import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

/**
 * Adds `Authorization: Bearer <token>` to API requests and handles auth failures:
 * 401 -> clear session and go to /login; 403 -> surfaced to the caller as forbidden.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notify = inject(NotificationService);

  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const isLoginRequest = req.url === auth.loginUrl;

  let outgoing = req;
  if (isApiRequest && !isLoginRequest) {
    const token = auth.getToken();
    if (token) {
      outgoing = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
    }
  }

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && isApiRequest && !isLoginRequest) {
        const wasLoggedIn = auth.currentAdmin() !== null;
        auth.logout();
        if (wasLoggedIn) {
          notify.warning('Your session has expired. Please sign in again.');
        }
        if (!router.url.startsWith('/login')) {
          router.navigate(['/login']);
        }
      }
      return throwError(() => err);
    })
  );
};
