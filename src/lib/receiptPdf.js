import { jsPDF } from "jspdf";

import { formatNaira } from "./formatCurrency";

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const FOREST = "#063d25";
const FOREST_DEEP = "#062a1c";
const GOLD = "#ffc928";
const MUTED = "#5f6b63";
const BORDER = "#e5ebe6";

function createPage() {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  return { canvas, ctx };
}

function clipText(ctx, text, maxWidth) {
  const value = String(text ?? "");
  if (ctx.measureText(value).width <= maxWidth) return value;
  let trimmed = value;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function roundedRect(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHeader(ctx, order, continued) {
  const gradient = ctx.createLinearGradient(0, 0, PAGE_WIDTH, 250);
  gradient.addColorStop(0, FOREST_DEEP);
  gradient.addColorStop(1, FOREST);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, PAGE_WIDTH, 250);

  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 250, PAGE_WIDTH, 8);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 44px Inter, Arial, sans-serif";
  ctx.fillText("DUNNKAYCE", 80, 104);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "600 20px Inter, Arial, sans-serif";
  ctx.fillText("CAMPUS FOOD DELIVERY", 80, 142);

  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 34px Inter, Arial, sans-serif";
  ctx.fillText(continued ? "RECEIPT (CONTINUED)" : "PAYMENT RECEIPT", PAGE_WIDTH - 80, 104);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "500 20px Inter, Arial, sans-serif";
  ctx.fillText(
    clipText(ctx, order.reference || String(order._id || ""), 520),
    PAGE_WIDTH - 80,
    142,
  );
  ctx.textAlign = "left";
}

function statusColor(status) {
  const value = String(status || "").toLowerCase();
  if (value === "paid") return { bg: "#e7f6ec", fg: "#0e7135" };
  if (value === "pending") return { bg: "#fff6df", fg: "#8a6100" };
  return { bg: "#fdecec", fg: "#a12626" };
}

function drawStatus(ctx, status, x, y) {
  ctx.font = "600 20px Inter, Arial, sans-serif";
  const label = clipText(ctx, status || "Unconfirmed", 220);
  const width = Math.max(160, ctx.measureText(label).width + 48);
  const colors = statusColor(status);
  roundedRect(ctx, x, y, width, 46, 23, colors.bg);
  ctx.fillStyle = colors.fg;
  ctx.textAlign = "center";
  ctx.fillText(label, x + width / 2, y + 31);
  ctx.textAlign = "left";
}

function drawInfo(ctx, order, customer, y) {
  const paid = order.paymentStatus === "Paid";
  const date = paid ? order.paidAt || order.createdAt : order.createdAt;
  const formattedDate = date
    ? new Date(date).toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

  ctx.fillStyle = MUTED;
  ctx.font = "600 18px Inter, Arial, sans-serif";
  ctx.fillText("CUSTOMER", 80, y);
  ctx.fillText("TRANSACTION", 640, y);

  ctx.fillStyle = "#14231b";
  ctx.font = "700 26px Inter, Arial, sans-serif";
  ctx.fillText(clipText(ctx, customer?.name || "Customer", 480), 80, y + 40);
  ctx.font = "500 20px Inter, Arial, sans-serif";
  ctx.fillStyle = MUTED;
  ctx.fillText(clipText(ctx, customer?.email || "—", 480), 80, y + 76);
  ctx.fillText(clipText(ctx, customer?.phone || "—", 480), 80, y + 108);

  ctx.fillStyle = "#14231b";
  ctx.font = "600 20px Inter, Arial, sans-serif";
  ctx.fillText(`Date: ${formattedDate}`, 640, y + 40);
  ctx.fillText(`Method: ${order.paymentMethod || "—"}`, 640, y + 76);
  ctx.fillText(`Channel: ${order.paymentChannel || "—"}`, 640, y + 108);
  ctx.fillText(`Delivery: ${order.hostel || "—"} · Room ${order.room || "—"}`, 640, y + 140);

  drawStatus(ctx, order.paymentStatus, 640, y + 166);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(80, y + 250);
  ctx.lineTo(PAGE_WIDTH - 80, y + 250);
  ctx.stroke();

  return y + 300;
}

function drawItemsHeader(ctx, y) {
  roundedRect(ctx, 80, y, PAGE_WIDTH - 160, 56, 12, "#f3f4f1");
  ctx.fillStyle = MUTED;
  ctx.font = "700 18px Inter, Arial, sans-serif";
  ctx.fillText("ITEM", 104, y + 36);
  ctx.textAlign = "center";
  ctx.fillText("QTY", 750, y + 36);
  ctx.fillText("UNIT", 900, y + 36);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT", PAGE_WIDTH - 104, y + 36);
  ctx.textAlign = "left";
  return y + 96;
}

function drawItem(ctx, item, y) {
  const qty = Number(item.qty ?? 1);
  const unit = Number(item.price ?? 0);
  ctx.fillStyle = "#14231b";
  ctx.font = "600 21px Inter, Arial, sans-serif";
  const soup = item.soupType ? ` (${item.soupType})` : "";
  ctx.fillText(clipText(ctx, `${item.name || "Food item"}${soup}`, 560), 104, y + 28);

  ctx.fillStyle = MUTED;
  ctx.font = "500 20px Inter, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(qty), 750, y + 28);
  ctx.fillText(formatNaira(unit), 900, y + 28);
  ctx.textAlign = "right";
  ctx.fillStyle = "#14231b";
  ctx.font = "600 21px Inter, Arial, sans-serif";
  ctx.fillText(formatNaira(unit * qty), PAGE_WIDTH - 104, y + 28);
  ctx.textAlign = "left";

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(80, y + 52);
  ctx.lineTo(PAGE_WIDTH - 80, y + 52);
  ctx.stroke();
  return y + 66;
}

function drawTotals(ctx, order, y) {
  const total = Number(order.total ?? 0);
  const deliveryFee = Number(order.deliveryFee ?? 0);
  const subtotal = Math.max(0, total - deliveryFee);

  const blockX = 700;
  const blockWidth = PAGE_WIDTH - 80 - blockX;
  const rows = [
    ["Subtotal", formatNaira(subtotal)],
    ["Delivery fee", formatNaira(deliveryFee)],
    ["Discount", formatNaira(order.discount ?? 0)],
  ];

  ctx.font = "500 21px Inter, Arial, sans-serif";
  rows.forEach(([label, value], index) => {
    const rowY = y + index * 42;
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.fillText(label, blockX, rowY);
    ctx.textAlign = "right";
    ctx.fillStyle = "#14231b";
    ctx.fillText(value, blockX + blockWidth, rowY);
  });

  roundedRect(ctx, blockX - 24, y + 118, blockWidth + 24, 72, 14, "#eef6f0");
  ctx.fillStyle = FOREST;
  ctx.font = "700 22px Inter, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("TOTAL PAID", blockX, y + 163);
  ctx.textAlign = "right";
  ctx.font = "700 30px Inter, Arial, sans-serif";
  ctx.fillText(formatNaira(total), blockX + blockWidth, y + 165);
  ctx.textAlign = "left";

  return y + 220;
}

function drawFooter(ctx, pageNumber) {
  ctx.fillStyle = MUTED;
  ctx.font = "500 18px Inter, Arial, sans-serif";
  ctx.fillText(
    "Thank you for ordering with DUNNKAYCE. Keep this receipt for your records.",
    80,
    PAGE_HEIGHT - 74,
  );
  ctx.textAlign = "right";
  ctx.fillText(`Page ${pageNumber}`, PAGE_WIDTH - 80, PAGE_HEIGHT - 74);
  ctx.textAlign = "left";
}

export function downloadReceiptPdf(order, customer) {
  if (!order) return;
  const items = Array.isArray(order.items) ? order.items : [];
  const pages = [];

  let { canvas, ctx } = createPage();
  drawHeader(ctx, order, false);
  let y = drawInfo(ctx, order, customer, 320);
  y = drawItemsHeader(ctx, y);

  let index = 0;
  let pageNumber = 1;
  while (index < items.length) {
    if (y > PAGE_HEIGHT - 360) {
      drawFooter(ctx, pageNumber);
      pages.push(canvas);
      pageNumber += 1;
      ({ canvas, ctx } = createPage());
      drawHeader(ctx, order, true);
      y = drawItemsHeader(ctx, 320);
    }
    y = drawItem(ctx, items[index], y);
    index += 1;
  }

  if (y > PAGE_HEIGHT - 320) {
    drawFooter(ctx, pageNumber);
    pages.push(canvas);
    pageNumber += 1;
    ({ canvas, ctx } = createPage());
    drawHeader(ctx, order, true);
    y = 320;
  }

  drawTotals(ctx, order, y);
  drawFooter(ctx, pageNumber);
  pages.push(canvas);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  pages.forEach((pageCanvas, pageIndex) => {
    if (pageIndex > 0) doc.addPage();
    doc.addImage(pageCanvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 210, 297);
  });

  const reference = String(order.reference || order._id || "receipt").replace(/[^a-z0-9_-]/gi, "-");
  doc.save(`dunnkayce-receipt-${reference}.pdf`);
}
