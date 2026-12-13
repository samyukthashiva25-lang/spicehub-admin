import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AddProduct, validateVariantRows } from './add-product';

describe('AddProduct', () => {
  let component: AddProduct;
  let fixture: ComponentFixture<AddProduct>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddProduct],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AddProduct);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('validateVariantRows', () => {
  it('accepts positive numeric prices with a weight', () => {
    expect(validateVariantRows([{ type: 'Loose', weight: '1 kg', price: '180', minOrder: '' }])).toBeNull();
  });

  it('rejects empty weight and non-positive or non-numeric prices', () => {
    expect(validateVariantRows([{ type: 'Loose', weight: '', price: 10, minOrder: '' }])).toContain('weight');
    expect(validateVariantRows([{ type: 'Loose', weight: '1 kg', price: 0, minOrder: '' }])).toContain('price');
    expect(validateVariantRows([{ type: 'Loose', weight: '1 kg', price: 'abc', minOrder: '' }])).toContain('price');
    expect(validateVariantRows([])).not.toBeNull();
  });
});
