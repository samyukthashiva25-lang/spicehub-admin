import { Component, OnInit } from '@angular/core';
import { CommonModule, TitleCasePipe, DatePipe, DecimalPipe } from '@angular/common';
import { OrderService } from '../../services/order'; 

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
  activeTab: string = 'ALL';
  searchQuery: string = '';
  metrics = { total: 0, pending: 0, confirmed: 0, delivered: 0, cancelled: 0 };

  constructor(private orderService: OrderService) {}

  ngOnInit(): void {
    this.fetchInitialData();
  }

  fetchInitialData(): void {
    this.orderService.getOrders().subscribe({
      next: (data: any[]) => {
        this.orders = data;
        this.calculateMetrics(data);
        this.applyFilters();
      },
      error: (err: any) => console.error('Failed to load system orders registry:', err)
    });
  }

  loadOrders(tabStatus: string): void {
    this.activeTab = tabStatus;
    this.applyFilters();
  }

  onSearch(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value.toLowerCase();
    this.applyFilters();
  }

  applyFilters(): void {
    let result = this.orders;
    
    if (this.activeTab !== 'ALL') {
      result = result.filter(o => o.orderStatus === this.activeTab);
    }
    
    if (this.searchQuery.trim() !== '') {
      result = result.filter(o => 
        o.id.toString().includes(this.searchQuery) || 
        o.buyerName.toLowerCase().includes(this.searchQuery)
      );
    }
    
    this.filteredOrders = result;
  }

  changeStatus(orderId: number, newStatus: string): void {
    this.orderService.updateOrderStatus(orderId, newStatus).subscribe({
      next: (updatedOrder: any) => {
        const index = this.orders.findIndex(o => o.id === orderId);
        if (index !== -1) {
          this.orders[index] = updatedOrder;
          this.calculateMetrics(this.orders);
          this.applyFilters();
        }
      },
      error: (err: any) => alert('Error attempting to process order lifecycle changes: ' + err.message)
    });
  }

  calculateMetrics(allOrders: any[]): void {
    this.metrics.total = allOrders.length;
    this.metrics.pending = allOrders.filter(o => o.orderStatus === 'PENDING').length;
    this.metrics.confirmed = allOrders.filter(o => o.orderStatus === 'CONFIRMED').length;
    this.metrics.delivered = allOrders.filter(o => o.orderStatus === 'DELIVERED').length;
    this.metrics.cancelled = allOrders.filter(o => o.orderStatus === 'CANCELLED').length;
  }

  viewOrderDetails(orderId: number): void {
    console.log('Navigating to full detail sheet layout view for target ID:', orderId);
  }
}