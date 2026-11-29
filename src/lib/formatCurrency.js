export function formatNaira(value) {
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `₦${amount.toLocaleString("en-NG")}`;
}
