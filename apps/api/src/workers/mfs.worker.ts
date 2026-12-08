/**
 * mfs.worker.ts — MFS Payment Reconciliation Worker (Redis-backed queue)
 *
 * Consumes: bull:mfs-reconciliation:jobs
 * Parses inbound SMS (bKash/Nagad) and persists via paymentsService.processInboundTransaction.
 * Safety: tenantId is REQUIRED (no hardcoded fallback tenant).
 */

import { dequeueJob, enqueueDeadLetter } from "../core/utils/queue.service";
import { parseBkashSms } from "../modules/payments/parsers/bkash.parser";
import { parseNagadSms } from "../modules/payments/parsers/nagad.parser";
import { paymentsService } from "../modules/payments/payments.service";
import { logger } from "../core/utils/logger";

const QUEUE = "mfs-reconciliation";

export class MfsWorker {
  private isRunning = false;
  private loopPromise: Promise<void> | null = null;

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info("Starting MFS Payment Reconciliation Background Worker...");
    this.loopPromise = this.processLoop();
  }

  stop() {
    this.isRunning = false;
  }

  private async processLoop() {
    while (this.isRunning) {
      try {
        const job = await dequeueJob(QUEUE);
        if (!job) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        await this.handleJob(job);
      } catch (err: any) {
        logger.error(`Error in MfsWorker loop: ${err.message}`);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  async handleJob(job: any) {
    const { sender, message, tenantId, gatewayHint } = job?.data || {};
    logger.info("Processing MFS SMS job", { sender, jobId: job?.id, tenantIdPresent: !!tenantId });

    let parsed = null;
    const lowerSender = String(sender || "").toLowerCase();
    const text = String(message || "");

    if (gatewayHint === "BKASH" || lowerSender.includes("bkash") || text.toLowerCase().includes("bkash")) {
      parsed = parseBkashSms(text);
    } else if (gatewayHint === "NAGAD" || lowerSender.includes("nagad") || text.toLowerCase().includes("nagad")) {
      parsed = parseNagadSms(text);
    } else {
      // Try both parsers as fallback
      parsed = parseBkashSms(text) || parseNagadSms(text);
    }

    if (!parsed) {
      logger.warn("Could not parse MFS SMS payload; dead-lettering", { sender, jobId: job?.id });
      await enqueueDeadLetter(QUEUE, job, "unparseable_sms");
      return { status: "dead_lettered", reason: "unparseable_sms" };
    }

    if (!tenantId) {
      // No tenant attribution = cannot safely persist tenant-scoped transaction
      logger.warn("MFS reconciliation skipped: tenantId missing in job payload; dead-lettering", {
        trxId: parsed.trxId,
        gateway: parsed.gateway,
        jobId: job?.id,
      });
      await enqueueDeadLetter(QUEUE, job, "missing_tenant_id");
      return { status: "dead_lettered", reason: "missing_tenant_id", trxId: parsed.trxId };
    }

    try {
      const result = await paymentsService.processInboundTransaction({
        tenantId,
        gateway: parsed.gateway,
        trxId: parsed.trxId,
        senderPhone: parsed.senderPhone,
        amount: parsed.amount,
        feeDeducted: parsed.feeDeducted,
      });

      logger.info("MFS reconciliation processed", {
        trxId: parsed.trxId,
        gateway: parsed.gateway,
        status: result?.status,
        jobId: job?.id,
      });
      return result;
    } catch (err: any) {
      logger.error("MFS reconciliation failed; dead-lettering", {
        trxId: parsed.trxId,
        gateway: parsed.gateway,
        tenantId,
        jobId: job?.id,
        error: err?.message,
      });
      await enqueueDeadLetter(QUEUE, { ...job, lastError: err?.message }, "processing_error");
      return { status: "dead_lettered", reason: "processing_error", trxId: parsed.trxId };
    }
  }
}

export const mfsWorker = new MfsWorker();


