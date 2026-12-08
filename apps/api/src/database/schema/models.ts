/**
 * TypeScript Data Models and Interfaces for all 14 MSSQL Tables
 * Matches Architecture.md §7.1 and Database schema.md §2 exactly.
 */

// 1. Tenants
export interface Tenant {
  Id: string;
  Name: string;
  Domain: string | null;
  SubscriptionTier: "STARTER" | "GROWTH" | "ENTERPRISE";
  Phone: string | null;
  IsActive: boolean;
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 2. Users
export interface User {
  Id: string;
  TenantId: string;
  Email: string;
  PasswordHash: string;
  FullName: string;
  Role: "OWNER" | "ADMIN" | "OPS" | "STAFF";
  IsActive: boolean;
  LastLoginAt: Date | null;
  CreatedAt: Date;
}

// 3. TenantPageMappings
export interface TenantPageMapping {
  Id: string;
  TenantId: string;
  Platform: "FACEBOOK" | "INSTAGRAM" | "WHATSAPP";
  PlatformPageId: string;
  PageAccessToken?: string | null; // legacy/plaintext (deprecated; prefer encrypted fields)
  PageAccessTokenEnc?: string | null;
  TokenEncVersion?: number | null;
  TokenLast4?: string | null;
  WebhookVerifyToken: string;
  IsActive: boolean;
  TokenValidationStatus?: "UNKNOWN" | "VALID" | "INVALID" | "EXPIRED" | "ERROR";
  TokenValidationMessage?: string | null;
  TokenLastValidatedAt?: Date | null;
  TokenRotatedAt?: Date | null;
  LastWebhookAt?: Date | null;
  LastWebhookEventId?: string | null;
  CreatedAt: Date;
  UpdatedAt: Date;
}

export interface ChannelAuditLog {
  Id: string;
  TenantId: string;
  ChannelMappingId?: string | null;
  UserId?: string | null;
  Action: string;
  Platform?: "FACEBOOK" | "INSTAGRAM" | "WHATSAPP" | null;
  PlatformPageId?: string | null;
  Details?: string | null;
  IpAddress?: string | null;
  CorrelationId?: string | null;
  CreatedAt: Date;
}

export interface WebhookEvent {
  Id: string;
  TenantId?: string | null;
  ChannelMappingId?: string | null;
  Source: "META" | "MFS" | "COURIER";
  Platform?: string | null;
  PlatformPageId?: string | null;
  ExternalEventId?: string | null;
  SignatureValid: boolean;
  Status: "RECEIVED" | "QUEUED" | "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
  PayloadHash?: string | null;
  PayloadJson?: string | null;
  ErrorMessage?: string | null;
  ReceivedAt: Date;
  ProcessedAt?: Date | null;
}

export interface InboundMessageDraft {
  Id: string;
  TenantId: string;
  ChannelMappingId?: string | null;
  WebhookEventId?: string | null;
  Platform: "FACEBOOK" | "INSTAGRAM" | "WHATSAPP";
  PlatformPageId?: string | null;
  SenderId?: string | null;
  ExternalMessageId?: string | null;
  MessageText?: string | null;
  NormalizedPhone?: string | null;
  NormalizedAddress?: string | null;
  ExtractedJson?: string | null;
  Status: "NEW" | "LINKED" | "CONVERTED" | "DISCARDED";
  LinkedOrderId?: string | null;
  ProcessingNotes?: string | null;
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 4. Products
export interface Product {
  Id: string;
  TenantId: string;
  Title: string;
  Description: string | null;
  Category: string | null;
  Images: string | null; // JSON string array
  IsPublished: boolean;
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 5. ProductVariants
export interface ProductVariant {
  Id: string;
  TenantId: string;
  ProductId: string;
  Sku: string;
  Title: string;
  Size: string | null;
  Color: string | null;
  Price: number;
  StockQuantity: number;
  WeightKg: number;
  Barcode: string | null;
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 6. Orders
export interface Order {
  Id: string;
  TenantId: string;
  OrderNumber: string;
  CustomerName: string;
  CustomerPhone: string;
  CustomerAddress: string;
  District: string;
  Thana: string;
  Subtotal: number;
  DeliveryFee: number;
  AdvancePaid: number;
  CodAmount: number;
  TaxAmount?: number;
  DiscountAmount?: number;
  TenderType?: "CASH" | "CARD" | "MFS" | null;
  PosTerminalId?: string | null;
  PosReceiptNumber?: string | null;
  PosClientVersion?: string | null;
  PosIdempotencyKey?: string | null;
  Status: "PENDING" | "CONFIRMED" | "PROCESSING" | "DISPATCHED" | "DELIVERED" | "CANCELLED" | "RTO_INITIATED" | "RTO_RETURNED";
  RiskScore: number;
  VerificationType: "NONE" | "IVR_OTP" | "WHATSAPP_OTP" | "MANUAL_CSR";
  RtoReason: string | null;
  Channel: "WEB" | "FACEBOOK_CHAT" | "WHATSAPP" | "POS_OFFLINE" | "MANUAL";
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 7. OrderItems
export interface OrderItem {
  Id: string;
  TenantId: string;
  OrderId: string;
  VariantId: string;
  Quantity: number;
  UnitPrice: number;
  Subtotal: number;
  IsReturned: boolean;
  CreatedAt: Date;
}

// 8. CourierConsignments
export interface CourierConsignment {
  Id: string;
  TenantId: string;
  OrderId: string;
  CourierName: "STEADFAST" | "PATHAO" | "REDX";
  ConsignmentId: string | null;
  TrackingCode: string | null;
  WeightKg: number;
  DeliveryCharge: number;
  CodToCollect: number;
  Status: "PENDING" | "IN_REVIEW" | "ACCEPTED" | "CANCELLED" | "IN_TRANSIT" | "DELIVERED" | "RETURN_INITIATED" | "RETURN_RECEIVED";
  RemittanceStatus: "UNPAID" | "PARTIAL" | "SETTLED";
  RemittedAmount: number;
  CreatedAt: Date;
}

// 9. MfsTransactions
export interface MfsTransaction {
  Id: string;
  TenantId: string;
  OrderId: string | null;
  Gateway: "BKASH" | "NAGAD";
  TrxId: string;
  SenderPhone: string;
  Amount: number;
  FeeDeducted: number;
  Status: "UNMATCHED" | "MATCHED" | "REFUNDED" | "SUSPICIOUS";
  CreatedAt: Date;
}

// 10. CustomerRiskProfiles
export interface CustomerRiskProfile {
  Id: string;
  TenantId: string;
  Phone: string;
  TotalOrders: number;
  SuccessfulDeliveries: number;
  CancelledOrders: number;
  RtoCount: number;
  LastRiskScore: number;
  IsGlobalBlacklisted: boolean;
  BlacklistReason: string | null;
  CreatedAt: Date;
  UpdatedAt: Date;
}

// 11. PosApiKeys
export interface PosApiKey {
  Id: string;
  TenantId: string;
  KeyHash: string;
  Label: string;
  IsActive: boolean;
  CreatedAt: Date;
  LastUsedAt?: Date | null;
}

export interface PosSyncIdempotency {
  Id: string;
  TenantId: string;
  IdempotencyKey: string;
  OrderId: string | null;
  OrderNumber: string | null;
  RequestHash: string;
  ResponseJson: string;
  TerminalId: string | null;
  CounterReceiptNumber: string | null;
  CreatedAt: Date;
  ExpiresAt: Date;
}

// 12. OtpVerifications
export interface OtpVerification {
  Id: string;
  TenantId: string;
  OrderId: string;
  Phone: string;
  OtpCodeHash: string;
  Method: "IVR_CALL" | "WHATSAPP_TEXT";
  Status: "PENDING" | "VERIFIED" | "EXPIRED" | "FAILED";
  Attempts: number;
  ExpiresAt: Date;
  CreatedAt: Date;
}

// 13. BdPostalRegistry
export interface BdPostalEntry {
  Id: number;
  District: string;
  Thana: string;
  PostCode: string | null;
  Division: string;
  DeliveryZone: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
}

// 14. AuditLogs
export interface AuditLog {
  Id: string;
  TenantId: string;
  UserId: string | null;
  Action: string;
  EntityType: string;
  EntityId: string;
  OldValue: string | null;
  NewValue: string | null;
  IpAddress: string | null;
  CorrelationId: string | null;
  CreatedAt: Date;
}

