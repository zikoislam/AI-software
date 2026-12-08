-- =============================================================================
-- Migration 007: Comment-to-Inbox Automation
-- - Adds CommentReplyEnabled and PublicCommentTemplate to dbo.AutoReplySettings
-- - Updates CK_ConversationMessages_Type to support COMMENT_PRIVATE_REPLY & COMMENT_PUBLIC_REPLY
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Add CommentReplyEnabled & PublicCommentTemplate to dbo.AutoReplySettings
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'CommentReplyEnabled'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD CommentReplyEnabled BIT NOT NULL DEFAULT 1;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'PublicCommentTemplate'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD PublicCommentTemplate NVARCHAR(MAX) NULL;
END
GO

-- 2. Update MessageType check constraint on dbo.ConversationMessages
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ConversationMessages_Type')
BEGIN
    ALTER TABLE dbo.ConversationMessages DROP CONSTRAINT CK_ConversationMessages_Type;
    ALTER TABLE dbo.ConversationMessages ADD CONSTRAINT CK_ConversationMessages_Type 
        CHECK (MessageType IN (
            N'INBOUND_USER', 
            N'AUTO_REPLY_RULE', 
            N'AUTO_REPLY_AI', 
            N'MANUAL_CSR', 
            N'TEMPLATE', 
            N'COMMENT_PRIVATE_REPLY', 
            N'COMMENT_PUBLIC_REPLY'
        ));
END
GO
