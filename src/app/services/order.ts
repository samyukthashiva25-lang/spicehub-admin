import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  
  private baseUrl = `${environment.apiUrl}/api/orders`;
  constructor(private http: HttpClient) {}

  getOrders(status?: string): Observable<any[]> {
    const url = status ? `${this.baseUrl}?status=${status}` : this.baseUrl;
    return this.http.get<any[]>(url);
  }

  updateOrderStatus(orderId: string, status: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/${orderId}/status?status=${status}`, {});
  }
}