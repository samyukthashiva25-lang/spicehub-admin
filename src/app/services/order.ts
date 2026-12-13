import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Order, OrderStatus } from '../models/order.model';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private baseUrl = `${environment.apiUrl}/api/orders`;

  constructor(private http: HttpClient) {}

  /** Returns all orders. The backend has no server-side status filter; filter client-side. */
  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(this.baseUrl);
  }

  updateOrderStatus(orderId: string, status: OrderStatus): Observable<unknown> {
    // HttpParams URL-encodes the value.
    const params = new HttpParams().set('status', status);
    return this.http.patch(`${this.baseUrl}/${encodeURIComponent(orderId)}/status`, {}, { params });
  }
}
