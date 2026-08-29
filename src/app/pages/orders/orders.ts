import { Component, OnInit } from '@angular/core';
import { CommonModule, TitleCasePipe, DatePipe, DecimalPipe } from '@angular/common';
import { OrderService } from '../../services/order';
import { UserService } from '../../services/user';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-orders',
  templateUrl: './orders.html',
  styleUrls: ['./orders.scss'],
  standalone: true,
  imports: [CommonModule, TitleCasePipe, DatePipe, DecimalPipe]
})
export class OrdersComponent implements OnInit {

  orders: any[] = [];
  filteredOrders: any[] = [];
  paginatedOrders: any[] = [];

  activeTab: string = 'ALL';
  searchQuery: string = '';

  // Pagination State Properties
  currentPage: number = 1;
  pageSize: number = 10;
  totalPages: number = 1;

  // Modal State Property
  selectedOrder: any | null = null;

  metrics = {
    total: 0,
    pending: 0,
    confirmed: 0,
    delivered: 0,
    cancelled: 0
  };

  constructor(
    private orderService: OrderService,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    this.fetchInitialData();
  }

  fetchInitialData(): void {

    this.userService.getAllUsers().subscribe({
      next: (users: User[]) => {

        const userMap = new Map<string, User>();

        users.forEach(user => {
          userMap.set(user.uid, user);
        });

        this.orderService.getOrders().subscribe({
          next: (orders: any[]) => {

            this.orders = orders.map(order => {

              const user = userMap.get(order.userId);

              return {
                ...order,

                buyerName: user?.ownername ?? 'Unknown',
                contactName: user?.ownername ?? 'Unknown',
                contactPhone: user?.phonenumber ?? '-',

                timestamp: order.timestamp
                  ? new Date(order.timestamp.replace('IST', 'GMT+0530'))
                  : null
              };

            });

            this.calculateMetrics(this.orders);
            this.applyFilters();
          },
          error: (err: any) => {
            console.error('Failed to load orders:', err);
          }
        });

      },
      error: (err: any) => {
        console.error('Failed to load users:', err);
      }
    });

  }

  loadOrders(tabStatus: string): void {
    this.activeTab = tabStatus;
    this.currentPage = 1;
    this.applyFilters();
  }

  onSearch(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value.toLowerCase();
    this.currentPage = 1;
    this.applyFilters();
  }

  applyFilters(): void {

    let result = this.orders;

    if (this.activeTab !== 'ALL') {
      result = result.filter(order => {
        if (this.activeTab === 'PENDING') {
          return order.status === 'PLACED' || order.status === 'PENDING';
        }
        return order.status === this.activeTab;
      });
    }

    if (this.searchQuery.trim() !== '') {
      result = result.filter(order =>
        order.orderId?.toLowerCase().includes(this.searchQuery) ||
        order.buyerName?.toLowerCase().includes(this.searchQuery) ||
        order.contactName?.toLowerCase().includes(this.searchQuery) ||
        order.contactPhone?.includes(this.searchQuery)
      );
    }

    this.filteredOrders = result;
    this.updatePagination();
  }

  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredOrders.length / this.pageSize) || 1;
    
    if (this.currentPage > this.totalPages) {
      this.currentPage = this.totalPages;
    }

    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.paginatedOrders = this.filteredOrders.slice(startIndex, endIndex);
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePagination();
    }
  }

  onPageSizeChange(event: Event): void {
    const selectedSize = (event.target as HTMLSelectElement).value;
    this.pageSize = Number(selectedSize);
    this.currentPage = 1;
    this.updatePagination();
  }

  changeStatus(orderId: string, newStatus: string): void {

    console.log('Updating:', orderId, newStatus);

    this.orderService.updateOrderStatus(orderId, newStatus).subscribe({

      next: (response: any) => {

        console.log('API Response:', response);

        const order = this.orders.find(o => o.orderId === orderId);

        if (order) {
          order.status = newStatus;
        }

        if (this.selectedOrder && this.selectedOrder.orderId === orderId) {
          this.selectedOrder.status = newStatus;
        }

        this.calculateMetrics(this.orders);
        this.applyFilters();
      },

      error: (err: any) => {
        console.error('Status update failed:', err);
        alert('Error updating order status');
      }

    });

  }

  calculateMetrics(allOrders: any[]): void {

    this.metrics.total = allOrders.length;

    this.metrics.pending = allOrders.filter(order =>
      order.status === 'PLACED' || order.status === 'PENDING'
    ).length;

    this.metrics.confirmed = allOrders.filter(order =>
      order.status === 'CONFIRMED'
    ).length;

    this.metrics.delivered = allOrders.filter(order =>
      order.status === 'DELIVERED'
    ).length;

    this.metrics.cancelled = allOrders.filter(order =>
      order.status === 'CANCELLED'
    ).length;

  }

  viewOrderDetails(orderId: string): void {
    const foundOrder = this.orders.find(o => o.orderId === orderId);
    if (foundOrder) {
      console.log('Raw Order Items:', foundOrder.items);
      this.selectedOrder = foundOrder;
    }
  }

  closeOrderDetails(): void {
    this.selectedOrder = null;
  }

}