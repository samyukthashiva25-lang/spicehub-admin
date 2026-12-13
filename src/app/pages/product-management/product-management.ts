import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductService } from '../../services/product';
import { Product } from '../../models/product.model';
import { Router, RouterLink } from '@angular/router';
import { NotificationService } from '../../services/notification.service';
import { apiErrorMessage } from '../../utils/http-error';

/** Inline placeholder so a missing/broken image never triggers a 404 or an onerror loop. */
export const PRODUCT_PLACEHOLDER_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="8" fill="#fff5f0"/>' +
      '<text x="32" y="40" font-size="24" text-anchor="middle">🌶️</text></svg>'
  );

interface VariantLike {
  type?: string;
  price?: number | string;
}

function parseVariants(variant: string | null | undefined): VariantLike[] {
  if (!variant) return [];
  try {
    const parsed = JSON.parse(variant);
    if (Array.isArray(parsed)) return parsed.filter((v) => v && typeof v === 'object');
    return parsed && typeof parsed === 'object' ? [parsed] : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'app-product-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './product-management.html',
  styleUrls: ['./product-management.scss']
})
export class ProductManagement implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly placeholderImage = PRODUCT_PLACEHOLDER_IMAGE;
  /** Ids of products whose publish toggle is being saved. */
  private pendingPublish = new Set<string>();

  // Clean master data source background cache to avoid repetitive backend round-trips
  masterProductsList: Product[] = [];

  // Entire filtered dataset array matching active criteria filters
  productsList: Product[] = [];
  
  // Track what is currently sliced onto the visible data grid view page
  paginatedProductsList: Product[] = [];

  // Pagination Configuration State (Defaulted to 25 records per specifications)
  currentPage: number = 1;
  pageSize: number = 25; 
  totalPages: number = 1;

  // Live real-time text query tracking property
  searchQuery: string = '';
  
  // Component overlay UI side-drawer viewport conditional toggle visibility flag
  isFilterDrawerOpen: boolean = false;

  // Multi-option state object structure tracking parameters from your slide-out panel
  filterState = {
    category: 'ALL',
    status: 'ALL',
    variantType: 'ALL'
  };

  // Live Analytics Properties
  totalProductsCount: number = 0;
  activeProductsCount: number = 0;
  categoriesCount: number = 0;
  categoriesListSummary: string = '';

  constructor(
    private productService: ProductService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadProducts();
  }

  // Automatically calculates dashboard values from the live API response array
  calculateDashboardMetrics(products: Product[]): void {
    this.totalProductsCount = products.length;
    
    this.activeProductsCount = products.filter(p => p.status === 'ACTIVE' || p.ispublished === true).length;
    
    // Calculate unique categories dynamically from API values
    const uniqueCategories = new Set(products.map(p => p.category).filter(Boolean));
    this.categoriesCount = uniqueCategories.size;

    // Generate dynamic category preview text from current database listings
    if (uniqueCategories.size > 0) {
      const distinctCategoriesArray = Array.from(uniqueCategories);
      const primaryPreview = distinctCategoriesArray.slice(0, 3).join(', ');
      this.categoriesListSummary = distinctCategoriesArray.length > 3 
        ? `${primaryPreview}...` 
        : primaryPreview;
    } else {
      this.categoriesListSummary = 'No categories found';
    }
    
    this.cdr.markForCheck();
  }

  openAddProductModal(): void {
    this.router.navigate(['/products/add']);
  }

  loadProducts(): void {
    this.productService.getAllProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (products: Product[]) => {
        this.masterProductsList = [...(products ?? [])];
        
        // Trigger calculation using fresh backend records
        this.calculateDashboardMetrics(this.masterProductsList);
        
        // Reset back to page 1 whenever fresh database loads occur
        this.currentPage = 1;
        
        // Pipe baseline data through filter evaluation gates to paint screen rows accurately
        this.applyProductFilterMapping();
      },
      error: (err: unknown) => {
        this.notify.error(apiErrorMessage(err, 'Failed to load products.'));
        this.masterProductsList = [];
        this.productsList = [];
        this.paginatedProductsList = [];
        this.calculateDashboardMetrics([]); // Reset counters safely on failure
        this.cdr.markForCheck();
      }
    });
  }

  // Interactive UI Layout Trigger Toggles
  toggleFilterDrawer(isOpen: boolean): void {
    this.isFilterDrawerOpen = isOpen;
    this.cdr.markForCheck();
  }

  // Stream trigger bound onto your Search input's (input) change listener
  filterProducts(): void {
    this.currentPage = 1; // Reset window viewport back to first page on keystroke filter change
    this.applyProductFilterMapping();
  }

  // Triggers when admin clicks "Reset All Filters" button inside drawer panel footer
  resetFilters(): void {
    this.filterState = {
      category: 'ALL',
      status: 'ALL',
      variantType: 'ALL'
    };
    this.searchQuery = '';
    this.currentPage = 1;
    this.applyProductFilterMapping();
    this.toggleFilterDrawer(false);
    this.notify.info('Product filters have been reset.');
  }

  // Triggers when admin clicks "Apply Filters" button inside drawer panel footer
  applyFilters(): void {
    this.currentPage = 1;
    this.applyProductFilterMapping();
    this.toggleFilterDrawer(false);
    this.notify.success('Catalog filters applied successfully.');
  }

  // PAGINATION WINDOW NAVIGATION HANDLERS
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePaginationSlice();
    }
  }

  onPageSizeChange(event: Event): void {
    this.pageSize = Number((event.target as HTMLSelectElement).value);
    this.currentPage = 1; // Reset view back to start to prevent out-of-bounds math indices
    this.applyProductFilterMapping();
  }

  private updatePaginationSlice(): void {
    // Calculate dynamic pagination thresholds
    this.totalPages = Math.ceil(this.productsList.length / this.pageSize) || 1;
    
    // Safety guard rails for out-of-bounds checks
    if (this.currentPage > this.totalPages) {
      this.currentPage = this.totalPages;
    }

    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;

    // Perform the page array slice to populate the screen array
    this.paginatedProductsList = this.productsList.slice(startIndex, endIndex);
    this.cdr.markForCheck();
  }

  // CORE COMBINED FILTER PIPELINE ENGINE (Chains Search Queries and Panel State settings)
  private applyProductFilterMapping(): void {
    const queryNormalized = this.searchQuery ? this.searchQuery.trim().toLowerCase() : '';

    this.productsList = this.masterProductsList.filter((product: Product) => {
      
      // 1. Text Title checking constraint gate
      if (queryNormalized && (!product.productname || !product.productname.toLowerCase().includes(queryNormalized))) {
        return false;
      }

      // 2. Category drop checking gate
      if (this.filterState.category !== 'ALL' && product.category !== this.filterState.category) {
        return false;
      }

      // 3. Status Value flag normalization check gate
      if (this.filterState.status !== 'ALL') {
        const currentStatus = product.status ? product.status.toUpperCase() : '';
        const targetStatus = this.filterState.status.toUpperCase();
        
        if (targetStatus === 'ACTIVE' && currentStatus !== 'ACTIVE' && currentStatus !== 'APPROVED') {
          return false;
        }
        if (targetStatus !== 'ACTIVE' && currentStatus !== targetStatus) {
          return false;
        }
      }

      // 4. Variant type (of the primary variant)
      if (this.filterState.variantType !== 'ALL') {
        const primaryVariant = parseVariants(product.variant)[0];
        if (!primaryVariant || primaryVariant.type !== this.filterState.variantType) {
          return false;
        }
      }

      return true; 
    });

    // Re-calculate visible blocks based on the final filtered result count
    this.updatePaginationSlice();
  }

  togglePublish(product: Product, event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    const targetId = product.id || product.productid;
    if (!targetId || this.pendingPublish.has(targetId)) {
      checkbox.checked = product.ispublished;
      return;
    }

    const ispublished = !product.ispublished;
    const updated: Product = { ...product, ispublished, status: ispublished ? 'ACTIVE' : 'INACTIVE' };
    this.pendingPublish.add(targetId);

    this.productService
      .updateProduct(targetId, updated)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.pendingPublish.delete(targetId);
          product.ispublished = updated.ispublished;
          product.status = updated.status;
          this.notify.success(`"${product.productname}" is now ${ispublished ? 'published' : 'hidden'}.`);
          this.calculateDashboardMetrics(this.masterProductsList);
          this.applyProductFilterMapping();
        },
        error: (err: unknown) => {
          this.pendingPublish.delete(targetId);
          checkbox.checked = product.ispublished;
          this.notify.error(apiErrorMessage(err, 'Failed to change product visibility.'));
          this.cdr.markForCheck();
        }
      });
  }

  deleteProduct(product: Product): void {
    const id = product.id || product.productid;
    if (!id) return;

    if (confirm(`Permanently delete "${product.productname || id}"?`)) {
      this.productService
        .deleteProduct(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.notify.success('Product deleted.');
            this.loadProducts();
          },
          error: (err: unknown) => {
            this.notify.error(apiErrorMessage(err, 'Could not delete the product.'));
          }
        });
    }
  }

  getVariantLabel(variantStr: string): string {
    const variants = parseVariants(variantStr);
    const primary = variants[0];
    if (!primary) return '-';
    const price = Number(primary.price);
    const pricePart = Number.isFinite(price) && price > 0 ? ` - Rs.${price}` : '';
    const more = variants.length > 1 ? ` (+${variants.length - 1} more)` : '';
    return `${primary.type || 'Variant'}${pricePart}${more}`;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.src !== this.placeholderImage) {
      img.src = this.placeholderImage;
    }
  }
}
