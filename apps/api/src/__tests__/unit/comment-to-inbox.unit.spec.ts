import { commentToInboxService } from "../../modules/meta/comment-to-inbox.service";

describe("CommentToInboxService Unit Tests", () => {
  it("should ignore echo comments sent by page's own ID", async () => {
    const result = await commentToInboxService.handleCommentEvent({
      platform: "FACEBOOK",
      platformPageId: "page_12345",
      postId: "post_999",
      commentId: "comment_111",
      senderId: "page_12345", // Same as page ID (echo)
      senderName: "My Brand Page",
      commentText: "Check our page",
      isEcho: true,
    });

    expect(result.handled).toBe(false);
    expect(result.reason).toBe("ECHO_PAGE_COMMENT_IGNORED");
  });

  it("should reject events with missing commentId or platformPageId", async () => {
    const result = await commentToInboxService.handleCommentEvent({
      platform: "FACEBOOK",
      platformPageId: "",
      postId: "post_999",
      commentId: "",
      senderId: "customer_456",
      senderName: "Rahim",
      commentText: "price?",
    });

    expect(result.handled).toBe(false);
    expect(result.reason).toBe("MISSING_COMMENT_OR_PAGE_ID");
  });
});
