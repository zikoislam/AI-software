-- =============================================================================
-- Migration 005: Make legacy plaintext token column nullable
-- When INTEGRATIONS_TOKEN_ENCRYPTION_KEY is configured, the integrations
-- service stores tokens exclusively in PageAccessTokenEnc (AES-256-GCM) and
-- inserts NULL into the legacy PageAccessToken column. Migration 004
-- documented this intent but never altered the column, so encrypted connects
-- failed with "Cannot insert the value NULL into column 'PageAccessToken'".
-- =============================================================================

USE [FCommerceDB];
GO

IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.TenantPageMappings')
      AND name = N'PageAccessToken' AND is_nullable = 0
)
BEGIN
    ALTER TABLE dbo.TenantPageMappings ALTER COLUMN PageAccessToken NVARCHAR(MAX) NULL;
END
GO
