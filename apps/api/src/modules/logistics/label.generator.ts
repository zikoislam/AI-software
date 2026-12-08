/**
 * label.generator.ts — 4x6 Thermal Shipping Label Generator
 *
 * Uses PDFKit to stream 4-inch x 6-inch (288pt x 432pt) formatted
 * thermal labels with sender, recipient, COD amount, and tracking barcode.
 */

const PDFDocument = require("pdfkit");
import { Response } from "express";

export interface LabelData {
  orderNumber: string;
  trackingCode: string;
  courierName: string;
  merchantName: string;
  merchantPhone: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  thana: string;
  codAmount: number;
}

export function generateThermalLabelsPdf(labels: LabelData[], res: Response) {
  // 4 inch x 6 inch in points: 1 inch = 72 points
  // 4 * 72 = 288 pt width, 6 * 72 = 432 pt height
  const doc = new PDFDocument({
    size: [288, 432],
    margins: { top: 15, bottom: 15, left: 15, right: 15 },
    autoFirstPage: false,
  });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "inline; filename=thermal_shipping_labels.pdf");

  doc.pipe(res);

  for (const label of labels) {
    doc.addPage();

    // 1. Header & Courier Badge
    doc
      .fontSize(14)
      .font("Helvetica-Bold")
      .text(label.courierName.toUpperCase(), { align: "center" });

    doc
      .fontSize(9)
      .font("Helvetica")
      .text(`Tracking: ${label.trackingCode}`, { align: "center" });

    doc.moveDown(0.5);
    doc.moveTo(15, doc.y).lineTo(273, doc.y).stroke();
    doc.moveDown(0.5);

    // 2. COD Cash to Collect Box (High Visibility for Delivery Rider)
    const codBoxTop = doc.y;
    doc.rect(15, codBoxTop, 258, 45).fillAndStroke("#F3F4F6", "#111827");
    doc.fillColor("#111827");
    doc
      .fontSize(10)
      .font("Helvetica-Bold")
      .text("CASH ON DELIVERY (COD)", 20, codBoxTop + 8);
    doc
      .fontSize(16)
      .font("Helvetica-Bold")
      .text(`BDT ${label.codAmount.toFixed(2)}`, 20, codBoxTop + 24);

    doc.fillColor("#000000");
    doc.y = codBoxTop + 55;

    // 3. Recipient Details
    doc.fontSize(10).font("Helvetica-Bold").text("DELIVER TO:");
    doc.fontSize(9).font("Helvetica-Bold").text(label.customerName);
    doc.fontSize(9).font("Helvetica").text(`Phone: ${label.customerPhone}`);
    doc
      .fontSize(8)
      .font("Helvetica")
      .text(`Address: ${label.customerAddress}, ${label.thana}, ${label.district}`);

    doc.moveDown(0.5);
    doc.moveTo(15, doc.y).lineTo(273, doc.y).stroke();
    doc.moveDown(0.5);

    // 4. Sender Details
    doc.fontSize(9).font("Helvetica-Bold").text("FROM (MERCHANT):");
    doc.fontSize(8).font("Helvetica").text(label.merchantName);
    doc.fontSize(8).font("Helvetica").text(`Phone: ${label.merchantPhone}`);
    doc.fontSize(8).font("Helvetica").text(`Order Ref: ${label.orderNumber}`);

    // 5. Simulated Barcode Block
    doc.moveDown(1);
    const barcodeY = doc.y;
    doc.rect(40, barcodeY, 208, 30).stroke("#6B7280");
    doc
      .fontSize(8)
      .font("Courier")
      .text(`*${label.trackingCode}*`, 40, barcodeY + 10, { width: 208, align: "center" });
  }

  doc.end();
}

