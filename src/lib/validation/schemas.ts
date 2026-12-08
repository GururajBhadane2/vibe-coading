import { z } from 'zod';

export const businessTypeSchema = z.enum(['retail', 'hotel', 'cafe', 'supplier']);
export const moduleKeySchema = z.enum(['retail', 'hotel', 'cafe', 'supplier', 'intelligence']);
export const paymentMethodSchema = z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']);

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, 'Business name must be at least 2 characters').max(120),
  businessType: businessTypeSchema,
  ownerName: z.string().trim().min(2, 'Owner name is required').max(100),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  address: z.string().trim().max(300).default(''),
  state: z.string().trim().max(80).default(''),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (val) => val === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(val),
      'Invalid 15-character Indian GSTIN format'
    )
    .default(''),
  currency: z.string().trim().min(3).max(5).default('INR'),
  modules: z.array(moduleKeySchema).min(1),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(150),
  sku: z.string().trim().max(64).default(''),
  categoryId: z.string().uuid().nullable().optional(),
  categoryName: z.string().trim().max(80).optional(),
  supplierId: z.string().uuid().nullable().optional(),
  unit: z.string().trim().min(1).max(20).default('pcs'),
  costPricePaise: z.number().int().min(0),
  sellingPricePaise: z.number().int().min(0),
  gstRateBps: z.number().int().min(0).max(5000).default(0),
  stockQuantity: z.number().min(0).default(0),
  minStock: z.number().min(0).default(5),
  imageUrl: z.string().trim().max(500).default(''),
  isService: z.boolean().default(false),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  quantityDelta: z.number().refine((v) => v !== 0, 'Adjustment delta cannot be zero'),
  movementType: z.enum(['purchase', 'adjustment', 'return']),
  reason: z.string().trim().max(240).default('Manual adjustment'),
});

export const customerInputSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  phone: z.string().trim().max(20).default(''),
  email: z.union([z.literal(''), z.string().trim().email()]).default(''),
  address: z.string().trim().max(300).default(''),
  gstin: z.string().trim().max(20).default(''),
  notes: z.string().trim().max(500).default(''),
});

export const invoiceItemInputSchema = z.object({
  productId: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(1).max(200),
  quantity: z.number().positive('Quantity must be greater than zero'),
  unitPricePaise: z.number().int().min(0),
  gstRateBps: z.number().int().min(0).max(5000).default(0),
  discountPaise: z.number().int().min(0).default(0),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().uuid().nullable().optional(),
  sourceModule: z.enum(['core', 'retail', 'hotel', 'cafe']).default('core'),
  discountPaise: z.number().int().min(0).default(0),
  paidPaise: z.number().int().min(0).default(0),
  paymentMethod: paymentMethodSchema.default('cash'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(500).default(''),
  items: z.array(invoiceItemInputSchema).min(1, 'At least one item is required'),
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amountPaise: z.number().int().positive('Payment amount must be positive'),
  method: paymentMethodSchema.default('upi'),
  reference: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(300).default(''),
});

export const expenseInputSchema = z.object({
  category: z.string().trim().min(1, 'Expense category is required').max(80),
  amountPaise: z.number().int().positive('Amount must be positive'),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: paymentMethodSchema.default('cash'),
  description: z.string().trim().max(300).default(''),
  vendorName: z.string().trim().max(120).default(''),
});

export const supplierInputSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(150),
  contactName: z.string().trim().max(100).default(''),
  phone: z.string().trim().max(20).default(''),
  email: z.union([z.literal(''), z.string().trim().email()]).default(''),
  gstin: z.string().trim().max(20).default(''),
  address: z.string().trim().max(300).default(''),
  leadTimeDays: z.number().int().min(0).max(365).default(3),
  notes: z.string().trim().max(500).default(''),
});

export const supplierInvoiceInputSchema = z.object({
  supplierId: z.string().uuid(),
  invoiceNumber: z.string().trim().min(1).max(80),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subtotalPaise: z.number().int().min(0),
  taxPaise: z.number().int().min(0),
  totalPaise: z.number().int().min(0),
  paidPaise: z.number().int().min(0).default(0),
  notes: z.string().trim().max(500).default(''),
  rawExtractedJson: z.record(z.string(), z.unknown()).nullable().optional(),
  addProductsToStock: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        quantity: z.number().positive(),
        unitPricePaise: z.number().int().min(0),
        gstRateBps: z.number().int().min(0).max(5000).default(0),
      })
    )
    .optional(),
});

export const roomInputSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  roomType: z.string().trim().min(1).max(60),
  floor: z.string().trim().max(20).default('1'),
  ratePerNightPaise: z.number().int().min(0),
  maxGuests: z.number().int().min(1).max(20).default(2),
  amenities: z.string().trim().max(300).default(''),
});

export const bookingInputSchema = z.object({
  roomId: z.string().uuid(),
  customerId: z.string().uuid().nullable().optional(),
  guestName: z.string().trim().min(1).max(120),
  guestPhone: z.string().trim().max(20).default(''),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guestsCount: z.number().int().min(1).max(20).default(1),
  notes: z.string().trim().max(400).default(''),
});

export const extractedInvoiceSchema = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  gstPaise: z.number().int().min(0),
  totalPaise: z.number().int().min(0),
  confidenceNote: z.string().default(''),
  items: z
    .array(
      z.object({
        productName: z.string().min(1),
        quantity: z.number().positive(),
        unitPricePaise: z.number().int().min(0),
        gstRateBps: z.number().int().min(0).max(5000).default(0),
        lineTotalPaise: z.number().int().min(0),
      })
    )
    .min(1),
});

export const copilotRequestSchema = z.object({
  question: z.string().trim().min(2, 'Please enter a question').max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(12)
    .optional(),
});

export const backupImportSchema = z.object({
  version: z.literal('1.0'),
  exportedAt: z.string(),
  business: z.object({
    name: z.string().min(1),
    business_type: businessTypeSchema,
    currency: z.string().default('INR'),
  }),
  categories: z.array(z.object({ name: z.string(), description: z.string().optional() })).default([]),
  suppliers: z.array(z.record(z.string(), z.unknown())).default([]),
  products: z.array(z.record(z.string(), z.unknown())).default([]),
  customers: z.array(z.record(z.string(), z.unknown())).default([]),
  expenses: z.array(z.record(z.string(), z.unknown())).default([]),
});
