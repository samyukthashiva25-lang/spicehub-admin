import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UserService } from './user';
import { environment } from '../../environments/environment';

describe('UserService', () => {
  let service: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only the changed fields on update', () => {
    service.updateUser('u1', { status: 'APPROVED', creditlimit: 10000 }).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/api/users/update/u1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ status: 'APPROVED', creditlimit: 10000 });
    req.flush({ message: 'ok' });
  });

  it('deletes a user by uid', () => {
    service.deleteUser('u 2').subscribe();
    const req = http.expectOne(`${environment.apiUrl}/api/users/delete/u%202`);
    expect(req.request.method).toBe('DELETE');
    req.flush({});
  });
});
