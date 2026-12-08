/**
 * tracking.service.ts — Enterprise Data Layer, GA4 & Meta CAPI Service
 *
 * Implements:
 * - Server-Side Measurement Protocol for Google Analytics 4 (GA4)
 * - Meta Conversions API (CAPI) with SHA-256 Enhanced Data Matching
 * - Event ID Deduplication between browser & server
 * - GTM / Universal DataLayer Embeddable Snippet Generator
 */

import crypto from "crypto";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { SaveTrackingSettingsInput, DispatchServerEventInput } from "./tracking.schema";

export class TrackingService {
  /**
   * SHA-256 Hashing for Enhanced Conversions privacy compliance
   */
  private hashSha256(value?: string | null): string | null {
    if (!value || typeof value !== "string") return null;
    const clean = value.trim().toLowerCase();
    if (!clean) return null;
    return crypto.createHash("sha256").update(clean).digest("hex");
  }

  /**
   * E.164 Phone Normalization for Meta/Google hashing
   */
  private normalizePhone(phone?: string | null): string | null {
    if (!phone) return null;
    let digits = phone.replace(/[^\d]/g, "");
    if (digits.startsWith("880")) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = digits.slice(1);
    return digits ? `+880${digits}` : null;
  }

  /**
   * Get Merchant Tracking Settings
   */
  async getSettings(tenantId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        Id, TenantId, Ga4MeasurementId, Ga4ApiSecret,
        GtmContainerId, MetaPixelId, MetaCapiToken, MetaTestEventCode,
        TiktokPixelId, IsServerSideEnabled, IsDataLayerEnabled,
        CreatedAt, UpdatedAt
      FROM dbo.MerchantTrackingSettings
      WHERE TenantId = @TenantId;
    `);

    return res.recordset[0] || null;
  }

  /**
   * Upsert Merchant Tracking Settings
   */
  async saveSettings(tenantId: string, data: SaveTrackingSettingsInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Ga4MeasurementId", data.ga4MeasurementId || null);
    req.input("Ga4ApiSecret", data.ga4ApiSecret || null);
    req.input("GtmContainerId", data.gtmContainerId || null);
    req.input("MetaPixelId", data.metaPixelId || null);
    req.input("MetaCapiToken", data.metaCapiToken || null);
    req.input("MetaTestEventCode", data.metaTestEventCode || null);
    req.input("TiktokPixelId", data.tiktokPixelId || null);
    req.input("IsServerSideEnabled", data.isServerSideEnabled !== false ? 1 : 0);
    req.input("IsDataLayerEnabled", data.isDataLayerEnabled !== false ? 1 : 0);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      DECLARE @ExistingId UNIQUEIDENTIFIER;
      SELECT @ExistingId = Id FROM dbo.MerchantTrackingSettings WHERE TenantId = @TenantId;

      IF @ExistingId IS NULL
      BEGIN
        INSERT INTO dbo.MerchantTrackingSettings (
          TenantId, Ga4MeasurementId, Ga4ApiSecret,
          GtmContainerId, MetaPixelId, MetaCapiToken, MetaTestEventCode,
          TiktokPixelId, IsServerSideEnabled, IsDataLayerEnabled,
          CreatedAt, UpdatedAt
        )
        OUTPUT inserted.*
        VALUES (
          @TenantId, @Ga4MeasurementId, @Ga4ApiSecret,
          @GtmContainerId, @MetaPixelId, @MetaCapiToken, @MetaTestEventCode,
          @TiktokPixelId, @IsServerSideEnabled, @IsDataLayerEnabled,
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      END
      ELSE
      BEGIN
        UPDATE dbo.MerchantTrackingSettings
        SET Ga4MeasurementId = @Ga4MeasurementId,
            Ga4ApiSecret = @Ga4ApiSecret,
            GtmContainerId = @GtmContainerId,
            MetaPixelId = @MetaPixelId,
            MetaCapiToken = @MetaCapiToken,
            MetaTestEventCode = @MetaTestEventCode,
            TiktokPixelId = @TiktokPixelId,
            IsServerSideEnabled = @IsServerSideEnabled,
            IsDataLayerEnabled = @IsDataLayerEnabled,
            UpdatedAt = SYSUTCDATETIME()
        OUTPUT inserted.*
        WHERE Id = @ExistingId;
      END
    `);

    return res.recordset[0];
  }

  /**
   * Dispatch Server-Side Tracking Event (GA4 Measurement Protocol + Meta CAPI)
   */
  async dispatchServerEvent(tenantId: string, event: DispatchServerEventInput) {
    const settings = await this.getSettings(tenantId);
    if (!settings || !settings.IsServerSideEnabled) {
      return { skipped: true, reason: "Server-side tracking not enabled or settings not found" };
    }

    const results: { ga4?: any; meta?: any } = {};

    // 1. Google Analytics 4 (GA4) Server-Side Measurement Protocol
    if (settings.Ga4MeasurementId && settings.Ga4ApiSecret) {
      try {
        const ga4Url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(
          settings.Ga4MeasurementId
        )}&api_secret=${encodeURIComponent(settings.Ga4ApiSecret)}`;

        const ga4Items = (event.items || []).map((item) => ({
          item_id: item.sku || item.variantId || "SKU-DEF",
          item_name: item.title,
          price: item.price,
          quantity: item.quantity,
          item_category: item.category || "General",
        }));

        const ga4Payload = {
          client_id: `server.${event.orderId || event.eventId || Date.now()}`,
          events: [
            {
              name: event.eventName,
              params: {
                transaction_id: event.orderNumber || event.orderId || event.eventId,
                value: event.value,
                currency: event.currency || "BDT",
                engagement_time_msec: "100",
                session_id: Date.now().toString(),
                items: ga4Items,
              },
            },
          ],
        };

        const res = await fetch(ga4Url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ga4Payload),
        });

        results.ga4 = { status: res.status, ok: res.ok };
        logger.info("GA4 Measurement Protocol dispatched", {
          tenantId,
          eventName: event.eventName,
          status: res.status,
        });
      } catch (err: any) {
        logger.warn("GA4 Measurement Protocol error", { error: err.message, tenantId });
        results.ga4 = { error: err.message };
      }
    }

    // 2. Meta Conversions API (CAPI) with SHA-256 Matching & Deduplication
    if (settings.MetaPixelId && settings.MetaCapiToken) {
      try {
        const metaUrl = `https://graph.facebook.com/v19.0/${encodeURIComponent(
          settings.MetaPixelId
        )}/events?access_token=${encodeURIComponent(settings.MetaCapiToken)}`;

        // Map GA4 standard event names to Meta Standard Events
        const metaEventNameMap: Record<string, string> = {
          view_item: "ViewContent",
          add_to_cart: "AddToCart",
          begin_checkout: "InitiateCheckout",
          purchase: "Purchase",
          lead: "Lead",
        };
        const metaEventName = metaEventNameMap[event.eventName] || "Purchase";

        // Enhanced User Matching Data
        const userData: Record<string, any> = {
          client_ip_address: "127.0.0.1",
          client_user_agent: "FCommerce-Server-CAPI/1.0",
        };

        if (event.customerPhone) {
          const norm = this.normalizePhone(event.customerPhone);
          const hashedPhone = this.hashSha256(norm);
          if (hashedPhone) userData.ph = [hashedPhone];
        }
        if (event.customerEmail) {
          const hashedEmail = this.hashSha256(event.customerEmail);
          if (hashedEmail) userData.em = [hashedEmail];
        }
        if (event.customerName) {
          const parts = event.customerName.trim().split(/\s+/);
          const fn = this.hashSha256(parts[0]);
          const ln = parts.length > 1 ? this.hashSha256(parts.slice(1).join(" ")) : undefined;
          if (fn) userData.fn = [fn];
          if (ln) userData.ln = [ln];
        }
        if (event.district) {
          const hashedCity = this.hashSha256(event.district);
          if (hashedCity) userData.ct = [hashedCity];
        }
        userData.country = [this.hashSha256("bd")];

        const metaContents = (event.items || []).map((item) => ({
          id: item.sku || item.variantId || "SKU-DEF",
          quantity: item.quantity,
          item_price: item.price,
        }));

        const metaPayload: any = {
          data: [
            {
              event_name: metaEventName,
              event_time: Math.floor(Date.now() / 1000),
              event_id: event.eventId, // KEY FOR DEDUPLICATION WITH BROWSER PIXEL!
              action_source: "website",
              user_data: userData,
              custom_data: {
                currency: event.currency || "BDT",
                value: event.value,
                content_type: "product",
                contents: metaContents,
                order_id: event.orderNumber || event.orderId,
              },
            },
          ],
        };

        if (settings.MetaTestEventCode) {
          metaPayload.test_event_code = settings.MetaTestEventCode;
        }

        const res = await fetch(metaUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(metaPayload),
        });

        const metaResData: any = await res.json();
        results.meta = { status: res.status, data: metaResData };
        logger.info("Meta CAPI event dispatched", {
          tenantId,
          eventName: metaEventName,
          status: res.status,
          eventsReceived: metaResData?.events_received,
        });
      } catch (err: any) {
        logger.warn("Meta CAPI dispatch error", { error: err.message, tenantId });
        results.meta = { error: err.message };
      }
    }

    return { success: true, results };
  }

  /**
   * Generates public client-side DataLayer & GTM embeddable script snippet
   */
  generateSnippet(settings: any): string {
    const gtmId = settings?.GtmContainerId || "";
    const metaPixelId = settings?.MetaPixelId || "";
    const ga4Id = settings?.Ga4MeasurementId || "";

    return `
<!-- Start F-Commerce Universal Data Layer & Tracking -->
<script>
  window.dataLayer = window.dataLayer || [];
  function fcommerceDataLayerPush(event, data, eventId) {
    var payload = Object.assign({
      event: event,
      event_id: eventId || ('evt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6)),
      timestamp: new Date().toISOString()
    }, data || {});
    window.dataLayer.push(payload);
    ${
      metaPixelId
        ? `if (typeof fbq === 'function') { fbq('trackCustom', event, payload, { eventID: payload.event_id }); }`
        : ""
    }
  }
</script>
${
  gtmId
    ? `<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');</script>
<!-- End Google Tag Manager -->`
    : ""
}
${
  metaPixelId
    ? `<!-- Meta Pixel Code -->
<script>
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${metaPixelId}');
fbq('track', 'PageView');
</script>
<!-- End Meta Pixel Code -->`
    : ""
}
<!-- End F-Commerce Universal Data Layer -->
`.trim();
  }
}

export const trackingService = new TrackingService();
