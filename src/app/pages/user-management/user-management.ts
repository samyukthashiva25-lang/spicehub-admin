import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../services/user';
import { OrderService } from '../../services/order';
import { RegisterUserRequest, User, UserStatus } from '../../models/user.model';
import { Order, OrderItem } from '../../models/order.model';
import { NotificationService } from '../../services/notification.service';
import { apiErrorMessage } from '../../utils/http-error';
import { parseTimestamp } from '../../utils/date';

interface NewUserForm {
  shopname: string;
  ownername: string;
  phonenumber: string;
  emailid: string;
  gstnumber: string;
  password: string;
  confirmPassword: string;
  creditlimit: number;
  image: string;
}

interface UserOrderView extends Order {
  date: Date | null;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './user-management.html',
  styleUrls: ['./user-management.scss']
})
export class UserManagement implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  activeTab: 'list' | 'approvals' = 'list';
  searchQuery: string = '';
  isUserModalOpen: boolean = false;
  isUserSubmitting: boolean = false;
  isDetailsModalOpen: boolean = false;
  selectedUser: User | null = null;
  /** Credit limit being edited in the details view (saved only on "Save changes"). */
  editCreditLimit: number = 0;
  isDetailsSaving: boolean = false;
  isLightboxOpen: boolean = false;
  lightboxTargetUser: User | null = null;

  /** Orders of the user shown in the details view. */
  selectedUserOrders: UserOrderView[] = [];
  isUserOrdersLoading: boolean = false;
  expandedOrderId: string | null = null;

  isFilterDrawerOpen: boolean = false;
  isCreditLimitModalOpen: boolean = false;
  creditLimitTargetUser: User | null = null;
  promptCreditLimit: number = 10000;
  isCreditLimitSubmitting: boolean = false;

  filterState = {
    status: 'ALL',
    maxCreditLimit: 1000000,
  };

  masterUsersList: User[] = [];
  masterApprovalsList: User[] = [];

  usersList: User[] = [];
  approvalsList: User[] = [];

  paginatedUsersList: User[] = [];
  paginatedApprovalsList: User[] = [];

  userCurrentPage: number = 1;
  userPageSize: number = 25;
  userTotalPages: number = 1;

  approvalCurrentPage: number = 1;
  approvalPageSize: number = 25;
  approvalTotalPages: number = 1;

  newUser: NewUserForm = this.getEmptyUserObject();

  constructor(
    private userService: UserService,
    private orderService: OrderService,
    private cdr: ChangeDetectorRef,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  setActiveTab(tab: 'list' | 'approvals'): void {
    this.activeTab = tab;
    this.cdr.markForCheck();
  }

  toggleFilterDrawer(isOpen: boolean): void {
    this.isFilterDrawerOpen = isOpen;
    this.cdr.markForCheck();
  }

  resetFilters(): void {
    this.filterState = {
      status: 'ALL',
      maxCreditLimit: 1000000,
    };
    this.searchQuery = '';

    this.userCurrentPage = 1;
    this.approvalCurrentPage = 1;

    this.applyFilterMapping();
    this.toggleFilterDrawer(false);
    this.notify.info('Search filters have been reset.');
  }

  applyFilters(): void {
    this.userCurrentPage = 1;
    this.approvalCurrentPage = 1;
    this.applyFilterMapping();
    this.toggleFilterDrawer(false);
    this.notify.success('Filters applied successfully.');
  }

  openViewDetailsModal(user: User): void {
    this.selectedUser = { ...user };
    this.editCreditLimit = Number(user.creditlimit) || 0;
    this.isDetailsModalOpen = true;
    this.selectedUserOrders = [];
    this.expandedOrderId = null;
    this.loadOrdersForUser(user.uid);
    this.cdr.markForCheck();
  }

  closeViewDetailsModal(): void {
    this.isDetailsModalOpen = false;
    this.selectedUser = null;
    this.selectedUserOrders = [];
    this.expandedOrderId = null;
    this.cdr.markForCheck();
  }

  toggleOrderExpanded(orderId: string): void {
    this.expandedOrderId = this.expandedOrderId === orderId ? null : orderId;
    this.cdr.markForCheck();
  }

  private loadOrdersForUser(uid: string): void {
    this.isUserOrdersLoading = true;
    this.orderService
      .getOrders()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (orders: Order[]) => {
          // Ignore late responses for a user that is no longer being viewed.
          if (this.selectedUser?.uid !== uid) return;
          this.selectedUserOrders = (orders ?? [])
            .filter((o) => o.userId === uid)
            .map((o) => ({ ...o, items: o.items ?? [], date: parseTimestamp(o.timestamp) }))
            .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
          this.expandedOrderId = this.selectedUserOrders[0]?.orderId ?? null;
          this.isUserOrdersLoading = false;
          this.cdr.markForCheck();
        },
        error: (err: unknown) => {
          this.isUserOrdersLoading = false;
          this.notify.error(apiErrorMessage(err, 'Could not load orders for this user.'));
          this.cdr.markForCheck();
        }
      });
  }

  itemLineTotal(item: OrderItem): number {
    const subtotal = Number(item.subtotal);
    if (Number.isFinite(subtotal) && subtotal > 0) return subtotal;
    const computed = Number(item.priceperunit) * Number(item.quantity);
    return Number.isFinite(computed) ? computed : 0;
  }

  saveCreditLimit(): void {
    const user = this.selectedUser;
    if (!user || this.isDetailsSaving) return;
    const creditlimit = Number(this.editCreditLimit);
    if (!Number.isFinite(creditlimit) || creditlimit < 0) {
      this.notify.warning('Credit limit must be a number greater than or equal to 0.');
      return;
    }
    if (creditlimit === Number(user.creditlimit)) {
      this.notify.info('No changes to save.');
      return;
    }

    this.isDetailsSaving = true;
    this.cdr.markForCheck();
    this.userService
      .updateUser(user.uid, { creditlimit })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isDetailsSaving = false;
          user.creditlimit = creditlimit;
          const master = this.masterUsersList.find((u) => u.uid === user.uid);
          if (master) master.creditlimit = creditlimit;
          this.notify.success(`Credit limit for "${user.shopname}" updated.`);
          this.applyFilterMapping();
        },
        error: (err: unknown) => {
          this.isDetailsSaving = false;
          this.notify.error(apiErrorMessage(err, 'Failed to update the credit limit.'));
          this.cdr.markForCheck();
        }
      });
  }

  deleteSelectedUser(): void {
    const user = this.selectedUser;
    if (!user) return;
    if (!confirm(`Permanently delete "${user.shopname}"? This cannot be undone.`)) return;

    this.userService
      .deleteUser(user.uid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notify.success(`"${user.shopname}" was deleted.`);
          this.closeViewDetailsModal();
          this.loadUsers();
        },
        error: (err: unknown) => {
          this.notify.error(apiErrorMessage(err, 'Failed to delete the user.'));
        }
      });
  }

  openImagePreviewLightbox(userRecord: User): void {
    if (!userRecord || !userRecord.image) {
      this.notify.warning('No shop board photo was attached to this registration.');
      return;
    }
    this.lightboxTargetUser = userRecord;
    this.isLightboxOpen = true;
    this.cdr.markForCheck();
  }

  closeImagePreviewLightbox(): void {
    this.isLightboxOpen = false;
    this.lightboxTargetUser = null;
    this.cdr.markForCheck();
  }

  loadUsers(): void {
    this.userService
      .getAllUsers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: User[]) => {
          const users = (data ?? []).filter((u) => (u.role ?? '').toUpperCase() !== 'ADMIN');

          this.masterUsersList = users.filter(
            (u) => u.status === 'APPROVED' || u.status === 'INACTIVE' || u.status === 'REJECTED'
          );
          this.masterApprovalsList = users.filter((u) => u.status === 'PENDING');

          this.userCurrentPage = 1;
          this.approvalCurrentPage = 1;

          this.applyFilterMapping();
        },
        error: (err: unknown) => {
          this.notify.error(apiErrorMessage(err, 'Failed to load users.'));
          this.masterUsersList = [];
          this.masterApprovalsList = [];
          this.usersList = [];
          this.approvalsList = [];
          this.paginatedUsersList = [];
          this.paginatedApprovalsList = [];
          this.cdr.markForCheck();
        }
      });
  }

  filterUsersByShopName(): void {
    this.userCurrentPage = 1;
    this.approvalCurrentPage = 1;
    this.applyFilterMapping();
  }

  goToUserPage(page: number): void {
    if (page >= 1 && page <= this.userTotalPages) {
      this.userCurrentPage = page;
      this.updateUserPaginationSlice();
    }
  }

  onUserPageSizeChange(event: Event): void {
    this.userPageSize = Number((event.target as HTMLSelectElement).value);
    this.userCurrentPage = 1;
    this.updateUserPaginationSlice();
  }

  private updateUserPaginationSlice(): void {
    this.userTotalPages = Math.ceil(this.usersList.length / this.userPageSize) || 1;

    if (this.userCurrentPage > this.userTotalPages) {
      this.userCurrentPage = this.userTotalPages;
    }

    const startIndex = (this.userCurrentPage - 1) * this.userPageSize;
    this.paginatedUsersList = this.usersList.slice(startIndex, startIndex + this.userPageSize);
    this.cdr.markForCheck();
  }

  goToApprovalPage(page: number): void {
    if (page >= 1 && page <= this.approvalTotalPages) {
      this.approvalCurrentPage = page;
      this.updateApprovalPaginationSlice();
    }
  }

  onApprovalPageSizeChange(event: Event): void {
    this.approvalPageSize = Number((event.target as HTMLSelectElement).value);
    this.approvalCurrentPage = 1;
    this.updateApprovalPaginationSlice();
  }

  private updateApprovalPaginationSlice(): void {
    this.approvalTotalPages = Math.ceil(this.approvalsList.length / this.approvalPageSize) || 1;

    if (this.approvalCurrentPage > this.approvalTotalPages) {
      this.approvalCurrentPage = this.approvalTotalPages;
    }

    const startIndex = (this.approvalCurrentPage - 1) * this.approvalPageSize;
    this.paginatedApprovalsList = this.approvalsList.slice(startIndex, startIndex + this.approvalPageSize);
    this.cdr.markForCheck();
  }

  private applyFilterMapping(): void {
    const query = this.searchQuery ? this.searchQuery.trim().toLowerCase() : '';
    const maxCredit = Number(this.filterState.maxCreditLimit);

    const matchesCriteria = (user: User): boolean => {
      if (query && !(user.shopname ?? '').toLowerCase().includes(query)) {
        return false;
      }
      const limit = Number(user.creditlimit);
      if (Number.isFinite(limit) && Number.isFinite(maxCredit) && limit > maxCredit) {
        return false;
      }
      return true;
    };

    if (this.filterState.status === 'ALL') {
      this.usersList = this.masterUsersList.filter(matchesCriteria);
      this.approvalsList = this.masterApprovalsList.filter(matchesCriteria);
    } else if (this.filterState.status === 'PENDING') {
      this.usersList = [];
      this.approvalsList = this.masterApprovalsList.filter(matchesCriteria);
    } else {
      this.usersList = this.masterUsersList
        .filter((u: User) => u.status === this.filterState.status)
        .filter(matchesCriteria);
      this.approvalsList = [];
    }

    this.updateUserPaginationSlice();
    this.updateApprovalPaginationSlice();
  }

  getEmptyUserObject(): NewUserForm {
    return {
      shopname: '', ownername: '', phonenumber: '', emailid: '', gstnumber: '',
      password: '', confirmPassword: '', creditlimit: 10000, image: ''
    };
  }

  openAddUserModal(): void {
    this.newUser = this.getEmptyUserObject();
    this.isUserSubmitting = false;
    this.isUserModalOpen = true;
    this.cdr.markForCheck();
  }

  closeUserModal(): void {
    this.isUserModalOpen = false;
    this.newUser = this.getEmptyUserObject(); // don't keep the typed password around
    this.cdr.markForCheck();
  }

  handleImageUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.notify.warning('Please choose an image file.');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.notify.warning('Image is larger than 5 MB. Please choose a smaller file.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => this.notify.error('Could not read the selected image.');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => this.notify.error('The selected file is not a valid image.');
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        let width = img.width;
        let height = img.height;
        const maxSize = 800;

        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          }
        } else if (height > maxSize) {
          width *= maxSize / height;
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          this.newUser.image = canvas.toDataURL('image/jpeg', 0.7);
          this.cdr.markForCheck();
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  submitUserForm(): void {
    if (this.isUserSubmitting) return;

    const shopname = this.newUser.shopname?.trim() ?? '';
    const ownername = this.newUser.ownername?.trim() ?? '';
    if (!shopname) {
      this.notify.warning('Shop Name is required.');
      return;
    }
    if (!ownername) {
      this.notify.warning('Owner Name is required.');
      return;
    }

    const cleanPhone = String(this.newUser.phonenumber ?? '').replace(/\s+/g, '');
    if (!/^\d{10}$/.test(cleanPhone)) {
      this.notify.warning('Please enter a valid 10-digit mobile number.');
      return;
    }

    const cleanEmail = this.newUser.emailid ? this.newUser.emailid.trim().toLowerCase() : '';
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      this.notify.warning('Please enter a valid email address.');
      return;
    }

    const cleanGst = this.newUser.gstnumber ? this.newUser.gstnumber.trim().toUpperCase() : '';
    if (cleanGst) {
      const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
      if (!gstRegex.test(cleanGst)) {
        this.notify.warning('Invalid GSTIN. It must be a 15-character GST number.');
        return;
      }
    }

    const password = this.newUser.password ?? '';
    if (password.length < 8) {
      this.notify.warning('Password must be at least 8 characters.');
      return;
    }
    if (password !== this.newUser.confirmPassword) {
      this.notify.warning('Passwords do not match.');
      return;
    }

    const creditlimit = Number(this.newUser.creditlimit);
    if (!Number.isFinite(creditlimit) || creditlimit < 0) {
      this.notify.warning('Credit limit must be a number greater than or equal to 0.');
      return;
    }

    const payload: RegisterUserRequest = {
      shopname,
      ownername,
      phonenumber: cleanPhone,
      emailid: cleanEmail,
      gstnumber: cleanGst || 'N/A',
      password,
      creditlimit,
      ...(this.newUser.image ? { image: this.newUser.image } : {})
    };

    this.isUserSubmitting = true;
    this.cdr.markForCheck();
    this.userService
      .createUser(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isUserSubmitting = false;
          this.notify.success(`User "${shopname}" was created and is pending approval.`);
          this.closeUserModal();
          this.loadUsers();
        },
        error: (err: unknown) => {
          this.isUserSubmitting = false;
          this.notify.error(apiErrorMessage(err, 'Could not create the user.'));
          this.cdr.markForCheck();
        }
      });
  }

  toggleUserStatus(user: User, event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    const updatedStatus: UserStatus = user.status === 'INACTIVE' ? 'APPROVED' : 'INACTIVE';

    this.userService
      .updateUser(user.uid, { status: updatedStatus })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notify.success(
            `"${user.shopname}" is now ${updatedStatus === 'APPROVED' ? 'active' : 'inactive'}.`
          );
          user.status = updatedStatus;
          this.applyFilterMapping();
        },
        error: (err: unknown) => {
          // The checkbox already flipped in the DOM; put it back to the real state.
          checkbox.checked = user.status === 'APPROVED';
          this.notify.error(apiErrorMessage(err, 'Failed to change the user status.'));
          this.cdr.markForCheck();
        }
      });
  }

  handleApprove(user: User): void {
    this.creditLimitTargetUser = user;
    this.promptCreditLimit = Number(user.creditlimit) > 0 ? Number(user.creditlimit) : 10000;
    this.isCreditLimitSubmitting = false;
    this.isCreditLimitModalOpen = true;
    this.cdr.markForCheck();
  }

  closeCreditLimitModal(): void {
    this.isCreditLimitModalOpen = false;
    this.creditLimitTargetUser = null;
    this.cdr.markForCheck();
  }

  submitApprovalWithLimit(): void {
    const target = this.creditLimitTargetUser;
    if (!target || this.isCreditLimitSubmitting) return;
    const creditlimit = Number(this.promptCreditLimit);
    if (!Number.isFinite(creditlimit) || creditlimit < 0) {
      this.notify.warning('Credit limit must be a number greater than or equal to 0.');
      return;
    }
    this.isCreditLimitSubmitting = true;
    this.cdr.markForCheck();

    this.userService
      .updateUser(target.uid, { status: 'APPROVED', creditlimit })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isCreditLimitSubmitting = false;
          this.notify.success(`"${target.shopname}" approved with a credit limit of ${creditlimit.toLocaleString('en-IN')}.`);
          this.closeCreditLimitModal();
          this.loadUsers();
        },
        error: (err: unknown) => {
          this.isCreditLimitSubmitting = false;
          this.notify.error(apiErrorMessage(err, 'Failed to approve the user.'));
          this.cdr.markForCheck();
        }
      });
  }

  handleReject(user: User): void {
    if (!confirm(`Reject the registration for "${user.shopname}"?`)) return;

    this.userService
      .updateUser(user.uid, { status: 'REJECTED' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notify.warning(`Registration for "${user.shopname}" was rejected.`);
          this.loadUsers();
        },
        error: (err: unknown) => {
          this.notify.error(apiErrorMessage(err, 'Failed to reject the registration.'));
        }
      });
  }
}
