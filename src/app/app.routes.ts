import { Routes } from '@angular/router';
import { Dashboard } from './pages/dashboard/dashboard';
import { UserManagement } from './pages/user-management/user-management';
import { ProductManagement } from './pages/product-management/product-management';
import { AddProduct } from './pages/add-product/add-product';
import { OrdersComponent } from './pages/orders/orders';
import { Login } from './pages/login/login';
import { authGuard, loginGuard } from './services/auth.guard';

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [loginGuard], title: 'Sign in | SpiceHub Admin' },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: Dashboard, title: 'Dashboard | SpiceHub Admin' },
      { path: 'users', component: UserManagement, title: 'Users | SpiceHub Admin' },
      { path: 'products', component: ProductManagement, title: 'Products | SpiceHub Admin' },
      { path: 'products/add', component: AddProduct, title: 'Add Product | SpiceHub Admin' },
      { path: 'products/edit/:id', component: AddProduct, title: 'Edit Product | SpiceHub Admin' },
      { path: 'orders', component: OrdersComponent, title: 'Orders | SpiceHub Admin' },
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
