import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { RegisterUserRequest, User, UserUpdate } from '../models/user.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private baseUrl = `${environment.apiUrl}/api/users`;

  constructor(private http: HttpClient) {}

  getAllUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/all`);
  }

  createUser(userData: RegisterUserRequest): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/register`, userData);
  }

  /** Partial (merge) update: send only the fields that change. */
  updateUser(uid: string, changes: UserUpdate): Observable<{ message?: string }> {
    return this.http.put<{ message?: string }>(
      `${this.baseUrl}/update/${encodeURIComponent(uid)}`,
      changes
    );
  }

  deleteUser(uid: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/delete/${encodeURIComponent(uid)}`);
  }
}
