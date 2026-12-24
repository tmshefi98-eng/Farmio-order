import {
  CATEGORY_LABELS,
  CURRENCY_META,
  CurrencyCode,
  DailyOrder,
  OrderItem,
} from '../types/veg';
import { formatFriendlyDate } from './date';

export function formatQty(quantity: number): string {
  if (Number.isInteger(quantity)) return String(quantity);
  return quantity.toFixed(2).replace(/\.?0+$/, '');
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency];
  const formatted = amount.toLocaleString(undefined, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${meta.symbol}${formatted}`;
}

export function getLineTotal(item: OrderItem): number {
  if (typeof item.unitPrice !== 'number' || Number.isNaN(item.unitPrice)) return 0;
  return item.quantity * item.unitPrice;
}

export function getOrderTotals(order: DailyOrder): {
  totalItems: number;
  checkedItems: number;
  pendingItems: number;
  itemsSubtotal: number;
  slipsSubtotal: number;
} {
  let checkedItems = 0;
  let itemsSubtotal = 0;
  for (const item of order.items) {
    if (item.checked) checkedItems += 1;
    itemsSubtotal += getLineTotal(item);
  }
  const slipsSubtotal = order.slips.reduce(
    (sum, s) => sum + (typeof s.billAmount === 'number' && !Number.isNaN(s.billAmount) ? s.billAmount : 0),
    0
  );
  return {
    totalItems: order.items.length,
    checkedItems,
    pendingItems: order.items.length - checkedItems,
    itemsSubtotal,
    slipsSubtotal,
  };
}

export function formatOrderAsText(order: DailyOrder, currency: CurrencyCode, includeChecked = true): string {
  const lines: string[] = [];
  lines.push(`Daily Veg Order — ${formatFriendlyDate(order.date)}`);
  if (order.orderNote?.trim()) {
    lines.push(`Note: ${order.orderNote.trim()}`);
  }
  lines.push('');

  const filtered = includeChecked ? order.items : order.items.filter((i) => !i.checked);
  if (filtered.length === 0) {
    lines.push('No items listed.');
    return lines.join('\n');
  }

  for (const item of filtered) {
    const mark = item.checked ? '[x]' : '[ ]';
    const pricePart =
      typeof item.unitPrice === 'number' && item.unitPrice > 0
        ? ` — ${formatMoney(getLineTotal(item), currency)}`
        : '';
    const notePart = item.note?.trim() ? ` (${item.note.trim()})` : '';
    lines.push(`${mark} ${item.name} — ${formatQty(item.quantity)} ${item.unit}${pricePart}${notePart}`);
  }

  const total = filtered.reduce((sum, i) => sum + getLineTotal(i), 0);
  if (total > 0) {
    lines.push('');
    lines.push(`Estimated total: ${formatMoney(total, currency)}`);
  }
  return lines.join('\n');
}

export function exportOrderCsv(order: DailyOrder, currency: CurrencyCode): void {
  const header = ['Date', 'Item', 'Category', 'Quantity', 'Unit', `Unit Price (${currency})`, `Line Total (${currency})`, 'Status', 'Note'];
  const escape = (val: string | number) => {
    const s = String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = order.items.map((item) => [
    order.date,
    item.name,
    CATEGORY_LABELS[item.category],
    formatQty(item.quantity),
    item.unit,
    item.unitPrice ?? '',
    item.unitPrice ? getLineTotal(item).toFixed(2) : '',
    item.checked ? 'Bought' : 'Pending',
    item.note ?? '',
  ]);
  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `veg-order-${order.date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
