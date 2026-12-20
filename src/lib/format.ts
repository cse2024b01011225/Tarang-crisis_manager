export function formatINR(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.round(Math.abs(amount));
  return `${sign}₹${abs.toLocaleString("en-IN")}`;
}

export function formatINRCompact(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs >= 100000) {
    const lakhs = abs / 100000;
    const formatted = lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(2).replace(/0$/, "");
    return `${sign}₹${formatted}L`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    const formatted = k % 1 === 0 ? k.toFixed(0) : k.toFixed(1);
    return `${sign}₹${formatted}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatDeltaINR(delta: number): string {
  if (delta === 0) return "₹0";
  const prefix = delta > 0 ? "+" : "−";
  return `${prefix}${formatINR(Math.abs(delta))}`;
}

export function clampPct(num: number): number {
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 10) / 10));
}
