import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { OrderService } from '../../services/order';
import { UserService } from '../../services/user';
import { NotificationService } from '../../services/notification.service';
import { User } from '../../models/user.model';
import {
  Order,
  OrderItem,
  OrderStatus,
  allowedNextStatuses,
  normalizeOrderStatus
} from '../../models/order.model';
import { apiErrorMessage } from '../../utils/http-error';
import { parseTimestamp } from '../../utils/date';

export interface OrderView extends Order {
  buyerName: string;
  contactName: string;
  contactPhone: string;
  date: Date | null;
}

const STATUS_LABELS: Record<string, string> = {
  PLACED: 'Placed',
  CONFIRMED: 'Confirmed',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled'
};

@Component({
  selector: 'app-orders',
  templateUrl: './orders.html',
  styleUrls: ['./orders.scss'],
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe]
})
export class OrdersComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  orders: OrderView[] = [];
  filteredOrders: OrderView[] = [];
  paginatedOrders: OrderView[] = [];

  activeTab: string = 'ALL';
  searchQuery: string = '';

  currentPage: number = 1;
  pageSize: number = 10;
  totalPages: number = 1;

  selectedOrder: OrderView | null = null;
  /** orderId currently being updated (prevents double submits). */
  updatingOrderId: string | null = null;

  metrics = {
    total: 0,
    pending: 0,
    confirmed: 0,
    delivered: 0,
    cancelled: 0
  };

  constructor(
    private orderService: OrderService,
    private userService: UserService,
    private notify: NotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.fetchInitialData();
  }

  fetchInitialData(): void {
    forkJoin({
      // Buyer names are a nice-to-have: still show orders if the user list fails.
      users: this.userService.getAllUsers().pipe(catchError(() => of([] as User[]))),
      orders: this.orderService.getOrders()
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ users, orders }) => {
          const userMap = new Map<string, User>();
          (users ?? []).forEach((user) => userMap.set(user.uid, user));

          this.orders = (orders ?? [])
            .map((order): OrderView => {
              const user = userMap.get(order.userId);
              return {
                ...order,
                items: order.items ?? [],
                buyerName: user?.shopname || user?.ownername || 'Unknown',
                contactName: user?.ownername || 'Unknown',
                contactPhone: user?.phonenumber || '-',
                date: parseTimestamp(order.timestamp)
              };
            })
            .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));

          this.calculateMetrics(this.orders);
          this.applyFilters();
        },
        error: (err: unknown) => {
          this.notify.error(apiErrorMessage(err, 'Failed to load orders.'));
          this.cdr.markForCheck();
        }
      });
  }

  loadOrders(tabStatus: string): void {
    this.activeTab = tabStatus;
    this.currentPage = 1;
    this.applyFilters();
  }

  onSearch(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.currentPage = 1;
    this.applyFilters();
  }

  applyFilters(): void {
    let result = this.orders;

    if (this.activeTab !== 'ALL') {
      result = result.filter((order) => {
        if (this.activeTab === 'PENDING') {
          return normalizeOrderStatus(order.status) === 'PLACED';
        }
        return order.status === this.activeTab;
      });
    }

    const q = this.searchQuery;
    if (q !== '') {
      result = result.filter(
        (order) =>
          (order.orderId ?? '').toLowerCase().includes(q) ||
          order.buyerName.toLowerCase().includes(q) ||
          order.contactName.toLowerCase().includes(q) ||
          order.contactPhone.includes(q)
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
    this.paginatedOrders = this.filteredOrders.slice(startIndex, startIndex + this.pageSize);
    this.cdr.markForCheck();
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePagination();
    }
  }

  onPageSizeChange(event: Event): void {
    this.pageSize = Number((event.target as HTMLSelectElement).value);
    this.currentPage = 1;
    this.updatePagination();
  }

  /** Statuses the backend will accept as the next status for this order. */
  nextStatuses(order: Order): readonly OrderStatus[] {
    return allowedNextStatuses(order.status);
  }

  isFinal(order: Order): boolean {
    return this.nextStatuses(order).length === 0;
  }

  statusLabel(status: string | null | undefined): string {
    const normalized = normalizeOrderStatus(status);
    return STATUS_LABELS[normalized] ?? (normalized ? normalized.charAt(0) + normalized.slice(1).toLowerCase() : '-');
  }

  onStatusSelect(order: OrderView, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const newStatus = select.value as OrderStatus;
    // Always show the current status until the server confirms the change.
    select.value = '';
    if (!newStatus) return;
    this.changeStatus(order.orderId, newStatus);
  }

  changeStatus(orderId: string, newStatus: OrderStatus): void {
    const order = this.orders.find((o) => o.orderId === orderId);
    if (!order || this.updatingOrderId) return;

    if (!allowedNextStatuses(order.status).includes(newStatus)) {
      this.notify.warning(`An order that is ${this.statusLabel(order.status)} cannot be changed to ${this.statusLabel(newStatus)}.`);
      return;
    }
    if (
      newStatus === 'CANCELLED' &&
      !confirm(
        order.paymentMethod === 'CREDIT_LIMIT'
          ? `Cancel order ${orderId}? The buyer's credit will be refunded.`
          : `Cancel order ${orderId}?`
      )
    ) {
      return;
    }

    this.updatingOrderId = orderId;
    this.cdr.markForCheck();

    this.orderService
      .updateOrderStatus(orderId, newStatus)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.updatingOrderId = null;
          order.status = newStatus;
          this.notify.success(`Order ${orderId} marked as ${this.statusLabel(newStatus)}.`);
          this.calculateMetrics(this.orders);
          this.applyFilters();
        },
        error: (err: unknown) => {
          this.updatingOrderId = null;
          this.notify.error(apiErrorMessage(err, 'Failed to update the order status.'));
          this.cdr.markForCheck();
        }
      });
  }

  calculateMetrics(allOrders: Order[]): void {
    const count = (status: string) =>
      allOrders.filter((order) => normalizeOrderStatus(order.status) === status).length;

    this.metrics = {
      total: allOrders.length,
      pending: count('PLACED'),
      confirmed: count('CONFIRMED'),
      delivered: count('DELIVERED'),
      cancelled: count('CANCELLED')
    };
  }

  itemLineTotal(item: OrderItem): number {
    const subtotal = Number(item.subtotal);
    if (Number.isFinite(subtotal) && subtotal > 0) return subtotal;
    const computed = Number(item.priceperunit) * Number(item.quantity);
    return Number.isFinite(computed) ? computed : 0;
  }

  hasAmount(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  }

  paymentLabel(method: string | null | undefined): string {
    if (method === 'CREDIT_LIMIT') return 'Credit Limit';
    if (method === 'COD') return 'COD';
    return method || '-';
  }

  trackByOrderId(_index: number, order: OrderView): string {
    return order.orderId;
  }

  viewOrderDetails(orderId: string): void {
    this.selectedOrder = this.orders.find((o) => o.orderId === orderId) ?? null;
    this.cdr.markForCheck();
  }

  closeOrderDetails(): void {
    this.selectedOrder = null;
    this.cdr.markForCheck();
  }
}
