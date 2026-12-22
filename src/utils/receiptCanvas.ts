import { OrderRecord } from '../types/shop';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatReceiptTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Generates and downloads a crisp Obsidian + Electric Yellow Glass digital receipt PNG
 * for any customer OrderRecord using pure HTML5 Canvas (zero external libraries).
 */
export function downloadOrderReceiptPng(order: OrderRecord): void {
  const width = 920;
  const rows: Array<{ label: string; value: string; accent?: string }> = [
    { label: 'ORDER ID', value: order.id, accent: '#FACC15' },
    { label: 'GAME / SERVICE', value: order.gameTitle },
    {
      label: 'PACKAGE',
      value: `${order.packageLabel}${order.quantity > 1 ? ` x${order.quantity}` : ''}`,
    },
    {
      label: 'PLAYER ID',
      value: `${order.playerId}${order.zoneId ? ` (${order.zoneId})` : ''}`,
    },
  ];
  if (order.playerName) {
    rows.push({ label: 'PLAYER NAME', value: order.playerName, accent: '#34D399' });
  }
  if (order.serverRegion) {
    rows.push({ label: 'SERVER', value: order.serverRegion });
  }
  if (order.promoCode && order.discountMmk) {
    rows.push({
      label: `PROMO (${order.promoCode})`,
      value: `-${order.discountMmk.toLocaleString()} Ks`,
      accent: '#34D399',
    });
  }
  if (order.voucherCode && order.discountMmk && !order.promoCode) {
    rows.push({
      label: `VOUCHER (${order.voucherCode})`,
      value: `-${order.discountMmk.toLocaleString()} Ks`,
      accent: '#34D399',
    });
  }
  rows.push({ label: 'DATE & TIME', value: formatReceiptTime(order.createdAt) });

  const rowHeight = 62;
  const headerHeight = 200;
  const detailsTop = headerHeight + 36;
  const totalBoxTop = detailsTop + rows.length * rowHeight + 24;
  const height = totalBoxTop + 190;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Obsidian background with subtle satin gold ambient glow
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#07080C');
  bgGrad.addColorStop(0.5, '#0C0E15');
  bgGrad.addColorStop(1, '#06070A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width - 140, 80, 20, width - 140, 80, 420);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Main glass card frame
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 34);
  ctx.fillStyle = 'rgba(20, 23, 32, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.stroke();

  // Electric Yellow header banner
  drawRoundedRect(ctx, 36, 36, width - 72, 148, 34);
  const yellowGrad = ctx.createLinearGradient(36, 36, width - 36, 184);
  yellowGrad.addColorStop(0, '#FDE047');
  yellowGrad.addColorStop(0.5, '#FACC15');
  yellowGrad.addColorStop(1, '#EAB308');
  ctx.fillStyle = yellowGrad;
  ctx.fill();

  // Square bottom corners of header strip for crisp card look
  ctx.fillRect(36, 148, width - 72, 36);

  ctx.fillStyle = '#06070A';
  ctx.font = '800 38px "Oxanium", "Outfit", sans-serif';
  ctx.fillText('HJN GAME SHOP', 76, 106);
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(6, 7, 10, 0.78)';
  ctx.fillText('OFFICIAL DIGITAL ORDER RECEIPT', 78, 140);

  // Status badge pill on top right
  const statusText =
    order.status === 'Delivered'
      ? 'COMPLETED'
      : order.status === 'Processing'
      ? 'PROCESSING'
      : 'CANCELLED';
  const statusColor =
    order.status === 'Delivered'
      ? '#065F46'
      : order.status === 'Processing'
      ? '#92400E'
      : '#991B1B';
  drawRoundedRect(ctx, width - 266, 86, 190, 48, 14);
  ctx.fillStyle = '#06070A';
  ctx.fill();
  ctx.fillStyle = statusText === 'COMPLETED' ? '#34D399' : statusText === 'PROCESSING' ? '#FACC15' : '#F87171';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, width - 171, 116);
  ctx.textAlign = 'left';

  // Details rows
  rows.forEach((row, idx) => {
    const y = detailsTop + idx * rowHeight;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(76, y);
      ctx.lineTo(width - 76, y);
      ctx.stroke();
    }
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(row.label, 76, y + 38);

    ctx.font = '700 21px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
    ctx.fillStyle = row.accent || '#F8FAFC';
    ctx.textAlign = 'right';
    const safeVal = row.value.length > 34 ? `${row.value.slice(0, 33)}…` : row.value;
    ctx.fillText(safeVal, width - 76, y + 39);
    ctx.textAlign = 'left';
  });

  // Total Paid highlight box
  drawRoundedRect(ctx, 72, totalBoxTop, width - 144, 92, 22);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.1)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.stroke();

  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('TOTAL PAID', 102, totalBoxTop + 53);

  ctx.font = '800 34px "Oxanium", "JetBrains Mono", monospace';
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'right';
  ctx.fillText(`${order.priceMmk.toLocaleString()} Ks`, width - 102, totalBoxTop + 57);
  ctx.textAlign = 'left';

  // Footer
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Thank you for shopping with HJN GAME SHOP · Status: ${statusColor ? statusText : statusText}`,
    width / 2,
    height - 54
  );

  // Clean footer text without color variable leakage
  ctx.clearRect(60, height - 76, width - 120, 32);
  ctx.fillStyle = 'rgba(20, 23, 32, 0.9)';
  ctx.fillRect(60, height - 76, width - 120, 32);
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('Thank you for shopping with HJN GAME SHOP · Verified Digital Receipt', width / 2, height - 54);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `HJN-Receipt-${order.id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
