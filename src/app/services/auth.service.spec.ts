import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService, NotAdminError } from './auth.service';

const baseUser = {
  uid: 'u1', shopname: 'HQ', ownername: 'Asha Rao', phonenumber: '9876543210', emailid: '',
  gstnumber: '', image: '', creditlimit: 0, status: 'APPROVED'
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('stores the session for an ADMIN user', () => {
    let name = '';
    service.login('9876543210', 'secret123').subscribe((u) => (name = u.ownername));
    const req = http.expectOne(service.loginUrl);
    expect(req.request.body).toEqual({ phonenumber: '9876543210', password: 'secret123' });
    req.flush({ ...baseUser, role: 'ADMIN', token: 'tok' });

    expect(name).toBe('Asha Rao');
    expect(service.getToken()).toBe('tok');
    expect(service.isAuthenticated()).toBe(true);
    expect(sessionStorage.getItem('spicehub-admin.session')).toContain('tok');
    expect(localStorage.getItem('spicehub-admin.session')).toBeNull();
  });

  it('rejects a non-admin user and keeps no token', () => {
    let error: unknown;
    service.login('9876543210', 'secret123').subscribe({ error: (e) => (error = e) });
    http.expectOne(service.loginUrl).flush({ ...baseUser, role: 'VENDOR', token: 'tok' });

    expect(error).toBeInstanceOf(NotAdminError);
    expect(service.getToken()).toBeNull();
    expect(sessionStorage.getItem('spicehub-admin.session')).toBeNull();
  });

  it('clears the session on logout', () => {
    service.login('9876543210', 'secret123').subscribe();
    http.expectOne(service.loginUrl).flush({ ...baseUser, role: 'ADMIN', token: 'tok' });
    service.logout();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentAdmin()).toBeNull();
  });
});
