import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersComponent } from './orders';
import { environment } from '../../../environments/environment';

describe('OrdersComponent', () => {
  let component: OrdersComponent;
  let fixture: ComponentFixture<OrdersComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads orders, parses both timestamp formats and only offers valid transitions', () => {
    http.expectOne(`${environment.apiUrl}/api/users/all`).flush([
      { uid: 'u1', shopname: 'Spice Mart', ownername: 'Ravi', phonenumber: '9876543210' }
    ]);
    http.expectOne(`${environment.apiUrl}/api/orders`).flush([
      { orderId: 'A', userId: 'u1', items: [], totalAmount: 100, status: 'PENDING', paymentMethod: 'COD', timestamp: '2026-06-03T10:00:00Z' },
      { orderId: 'B', userId: 'u1', items: [], totalAmount: 50, status: 'DELIVERED', paymentMethod: 'CREDIT_LIMIT', timestamp: 'Mon Jun 02 10:11:12 UTC 2026' }
    ]);

    expect(component.orders.length).toBe(2);
    expect(component.orders[0].buyerName).toBe('Spice Mart');
    expect(component.orders.every((o) => o.date instanceof Date)).toBe(true);
    expect(component.metrics.pending).toBe(1);
    expect(component.nextStatuses(component.orders[0])).toEqual(['CONFIRMED', 'CANCELLED']);
    expect(component.isFinal(component.orders[1])).toBe(true);
  });
});
