import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter, map } from 'rxjs';
import { NotificationService } from './services/notification.service';
import { LoadingService } from './services/loading.service';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly notify = inject(NotificationService);
  readonly loading = inject(LoadingService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  /** The sidebar shell is hidden on the login page and whenever nobody is signed in. */
  readonly showShell = computed(
    () => this.auth.currentAdmin() !== null && !this.currentUrl().startsWith('/login')
  );

  readonly adminName = computed(() => {
    const admin = this.auth.currentAdmin();
    return admin?.ownername || admin?.shopname || 'Admin';
  });

  readonly adminInitials = computed(() => {
    const parts = this.adminName().trim().split(/\s+/).filter(Boolean);
    const initials = parts.slice(0, 2).map((p) => p[0]).join('');
    return (initials || 'AD').toUpperCase();
  });

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
    this.notify.info('You have been signed out.');
  }
}
