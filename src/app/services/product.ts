import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product } from '../models/product.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private baseUrl = `${environment.apiUrl}/api/products`;

  constructor(private http: HttpClient) {}

  getAllProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.baseUrl}/all`);
  }

  addProduct(product: Product): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/add`, product);
  }

  updateProduct(id: string, product: Product): Observable<unknown> {
    return this.http.put(`${this.baseUrl}/update/${encodeURIComponent(id)}`, product);
  }

  deleteProduct(id: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/delete/${encodeURIComponent(id)}`);
  }
}
