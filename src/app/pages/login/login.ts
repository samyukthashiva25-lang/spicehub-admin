import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService, NotAdminError } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { apiErrorMessage } from '../../utils/http-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.scss']
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  phonenumber = '';
  password = '';
  showPassword = false;
  submitting = false;
  errorMessage = '';

  submit(): void {
    if (this.submitting) return;

    const phone = this.phonenumber.replace(/\s+/g, '');
    if (!/^\d{10}$/.test(phone)) {
      this.setError('Enter your 10-digit mobile number.');
      return;
    }
    if (!this.password) {
      this.setError('Enter your password.');
      return;
    }

    this.submitting = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.auth
      .login(phone, this.password)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (admin) => {
          this.submitting = false;
          this.password = '';
          this.notify.success(`Welcome back, ${admin.ownername || admin.shopname || 'Admin'}.`);
          this.router.navigateByUrl(this.safeReturnUrl());
        },
        error: (err: unknown) => {
          this.submitting = false;
          if (err instanceof NotAdminError) {
            this.setError('This account does not have admin access.');
          } else if (err instanceof HttpErrorResponse && err.status === 401) {
            this.setError(apiErrorMessage(err, 'Invalid mobile number or password.'));
          } else {
            this.setError(apiErrorMessage(err, 'Sign in failed. Please try again.'));
          }
        }
      });
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
    this.cdr.markForCheck();
  }

  private setError(message: string): void {
    this.errorMessage = message;
    this.cdr.markForCheck();
  }

  /** Only allow in-app relative return URLs (avoid open redirects). */
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    if (url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login')) {
      return url;
    }
    return '/dashboard';
  }
}
