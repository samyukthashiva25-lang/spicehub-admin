import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { ProductService } from '../../services/product';
import { Product } from '../../models/product.model';
import { NotificationService } from '../../services/notification.service';
import { apiErrorMessage } from '../../utils/http-error';

/** One row of the `variant` JSON array stored on a product. */
export interface VariantRow {
  type: string;
  weight: string;
  price: number | string;
  minOrder: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Validates variant rows the same way the backend does (non-empty weight, price a positive number).
 * Returns an error message, or null when valid.
 */
export function validateVariantRows(rows: VariantRow[]): string | null {
  if (!rows.length) return 'Add at least one variant.';
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const label = `Variant ${i + 1}`;
    if (!String(row.weight ?? '').trim()) return `${label}: weight is required.`;
    const priceText = String(row.price ?? '').replace(/^\s*(rs\.?|₹)\s*/i, '').replace(/,/g, '').trim();
    const price = Number(priceText);
    if (!priceText || !Number.isFinite(price) || price <= 0) {
      return `${label}: price must be a number greater than 0.`;
    }
  }
  return null;
}

@Component({
  selector: 'app-add-product',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './add-product.html',
  styleUrls: ['./add-product.scss']
})
export class AddProduct implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  isEditing: boolean = false;
  isSaving: boolean = false;
  productIdFromRoute: string | null = null;

  product: Product = {
    productid: '',
    productname: '',
    category: '',
    variant: '',
    description: '',
    ispublished: true,
    status: 'ACTIVE',
    tags: '',
    images: ''
  };

  selectedProductTags: string[] = [];
  tagInputString: string = '';
  availablePresetBadges: string[] = ['Best Seller', 'Organic', 'Premium', 'New Arrival', 'Hot Pick'];

  variantsRows: VariantRow[] = [
    { type: 'Loose', weight: '1 kg', price: '', minOrder: '5 kg' }
  ];

  constructor(
    private productService: ProductService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.productIdFromRoute = this.route.snapshot.paramMap.get('id');

    if (this.productIdFromRoute) {
      this.isEditing = true;
      this.loadProductForEditing(this.productIdFromRoute);
    } else {
      this.generateSequentialProductId();
    }
  }

  /** Next id = highest existing SPH-<n> + 1 (counting products would reuse ids after deletes). */
  generateSequentialProductId(): void {
    this.productService.getAllProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (products: Product[]) => {
        const maxExisting = (products ?? []).reduce((max, p) => {
          const match = /^SPH-(\d+)$/i.exec(p.productid ?? '');
          return match ? Math.max(max, Number(match[1])) : max;
        }, 100);
        this.product.productid = `SPH-${maxExisting + 1}`;
        this.cdr.markForCheck();
      },
      error: () => {
        this.product.productid = 'SPH-' + Date.now().toString().slice(-6);
        this.cdr.markForCheck();
      }
    });
  }

  loadProductForEditing(id: string): void {
    this.productService.getAllProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (products: Product[]) => {
        const foundProduct = (products ?? []).find(p => p.id === id || p.productid === id);

        if (!foundProduct) {
          this.notify.error(`Product not found: ${id}`);
          this.router.navigate(['/products']);
          return;
        }

        this.product = {
          ...foundProduct,
          ispublished: foundProduct.ispublished ?? foundProduct.status === 'ACTIVE'
        };

        if (foundProduct.variant) {
          try {
            const parsed = JSON.parse(foundProduct.variant);
            const rows = (Array.isArray(parsed) ? parsed : [parsed]).filter((r) => r && typeof r === 'object');
            if (rows.length) {
              this.variantsRows = rows.map((r) => ({
                type: String(r.type ?? ''),
                weight: String(r.weight ?? ''),
                price: r.price ?? '',
                minOrder: String(r.minOrder ?? '')
              }));
            }
          } catch {
            this.notify.warning('This product has invalid variant data; please re-enter its variants.');
          }
        }

        this.selectedProductTags = (foundProduct.tags ?? '')
          .split(',')
          .map(t => t.trim())
          .filter(t => t.length > 0);

        this.cdr.markForCheck();
      },
      error: (err: unknown) => this.notify.error(apiErrorMessage(err, 'Failed to load the product.'))
    });
  }

  togglePresetBadge(badge: string): void {
    const index = this.selectedProductTags.indexOf(badge);
    if (index > -1) {
      this.selectedProductTags.splice(index, 1);
    } else {
      this.selectedProductTags.push(badge);
    }
    this.syncTagsToProductModel();
  }

  addCustomTag(event: Event): void {
    event.preventDefault();
    const tagText = this.tagInputString.trim().replace(/,/g, ' ');

    if (tagText && !this.selectedProductTags.includes(tagText)) {
      this.selectedProductTags.push(tagText);
    }
    this.tagInputString = '';
    this.syncTagsToProductModel();
  }

  removeCustomTag(index: number): void {
    this.selectedProductTags.splice(index, 1);
    this.syncTagsToProductModel();
  }

  private syncTagsToProductModel(): void {
    this.product.tags = this.selectedProductTags.join(', ');
    this.cdr.markForCheck();
  }

  getTagThemeClass(tag: string): string {
    const normalized = tag.toLowerCase().trim();
    if (normalized.includes('best')) return 'best-seller';
    if (normalized.includes('organic')) return 'organic';
    if (normalized.includes('premium')) return 'premium';
    if (normalized.includes('new')) return 'new-arrival';
    if (normalized.includes('hot')) return 'hot-pick';
    return 'tag-default';
  }

  handleProductImageUpload(event: Event): void {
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
          this.product.images = canvas.toDataURL('image/jpeg', 0.7);
          this.cdr.markForCheck();
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  addNewVariantRow(): void {
    this.variantsRows = [...this.variantsRows, { type: '', weight: '', price: '', minOrder: '' }];
    this.cdr.markForCheck();
  }

  removeVariantRow(index: number): void {
    if (this.variantsRows.length > 1) {
      this.variantsRows = this.variantsRows.filter((_, i) => i !== index);
      this.cdr.markForCheck();
    }
  }

  saveFullProduct(isDraft: boolean = false): void {
    if (this.isSaving) return;

    const productname = (this.product.productname ?? '').trim();
    if (!productname || !this.product.category) {
      this.notify.warning('Please fill out all mandatory fields marked with an asterisk (*).');
      return;
    }

    const variantError = validateVariantRows(this.variantsRows);
    if (variantError) {
      this.notify.warning(variantError);
      return;
    }

    const variants = this.variantsRows.map((row) => ({
      type: String(row.type ?? '').trim(),
      weight: String(row.weight ?? '').trim(),
      price: Number(String(row.price).replace(/^\s*(rs\.?|₹)\s*/i, '').replace(/,/g, '').trim()),
      minOrder: String(row.minOrder ?? '').trim()
    }));

    // "Save as Draft" always stores a hidden draft; "Save" honours the Product Status toggle.
    const ispublished = isDraft ? false : !!this.product.ispublished;
    const status = isDraft ? 'DRAFT' : ispublished ? 'ACTIVE' : 'INACTIVE';

    const finalPayload: Product = {
      ...this.product,
      productname,
      ispublished,
      status,
      variant: JSON.stringify(variants),
      tags: this.selectedProductTags.join(', ')
    };

    const targetId = this.product.id || this.productIdFromRoute;
    const request$ = this.isEditing && targetId
      ? this.productService.updateProduct(targetId, finalPayload)
      : this.productService.addProduct(finalPayload);

    this.isSaving = true;
    this.cdr.markForCheck();

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving = false;
        this.notify.success(
          this.isEditing
            ? `"${productname}" was updated.`
            : isDraft
              ? `"${productname}" was saved as a draft.`
              : `"${productname}" was added to the catalogue.`
        );
        this.router.navigate(['/products']);
      },
      error: (err: unknown) => {
        this.isSaving = false;
        this.notify.error(apiErrorMessage(err, 'Failed to save the product.'));
        this.cdr.markForCheck();
      }
    });
  }
}
