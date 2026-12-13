import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrderService } from './order';
import { environment } from '../../environments/environment';

describe('OrderService', () => {
  let service: OrderService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(OrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('fetches all orders', () => {
    service.getOrders().subscribe((orders) => expect(orders).toEqual([]));
    http.expectOne(`${environment.apiUrl}/api/orders`).flush([]);
  });

  it('patches the status as an encoded query param', () => {
    service.updateOrderStatus('ORD/1', 'CONFIRMED').subscribe();
    const req = http.expectOne(
      (r) => r.url === `${environment.apiUrl}/api/orders/ORD%2F1/status` && r.params.get('status') === 'CONFIRMED'
    );
    expect(req.request.method).toBe('PATCH');
    req.flush({});
  });
});
