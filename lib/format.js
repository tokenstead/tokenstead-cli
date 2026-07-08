// Output formatting helpers. Currency uses extra decimals for small amounts
// (a single-prompt cost is often fractions of a cent) and fewer for larger
// ones, so $0.0004 reads clearly while $12.50 doesn't show as $12.500000.
// Excess trailing zeros are trimmed, but never below 2 decimal places - a
// price reads as "$0.10" not "$0.1", while a sub-cent cost keeps the precision
// it needs ($0.0004 not $0.000400).
function trimZerosKeepMin2(s) {
  let t = s.replace(/0+$/, "").replace(/\.$/, "");
  if (t.includes(".")) {
    const [int, dec] = t.split(".");
    if (dec.length < 2) t = `${int}.${dec.padEnd(2, "0")}`;
  }
  return t;
}

export function formatUsd(n) {
  const abs = Math.abs(n);
  if (abs === 0) return "$0";
  if (abs < 0.01) return "$" + trimZerosKeepMin2(n.toFixed(6));
  if (abs < 1) return "$" + trimZerosKeepMin2(n.toFixed(4));
  return "$" + n.toFixed(2);
}

export function formatTokens(n) {
  return Number(n).toLocaleString("en-US");
}

// Pad/align a string for a fixed-width column. Negative width = right-align.
function pad(str, width) {
  const s = String(str);
  if (width < 0) return s.padStart(-width - 1) + " ";
  return s.padEnd(width + 1);
}

// Render rows as aligned columns given a header + per-row array of cells.
// Column widths are derived from the max cell width in any row (incl header).
export function table(header, rows) {
  const widths = header.map((h, i) => {
    const cellWidths = rows.map((r) => String(r[i] ?? "").length);
    return Math.max(String(h).length, ...cellWidths);
  });
  const fmtRow = (cells) =>
    cells.map((c, i) => pad(c, widths[i])).join(" ").trimEnd();
  const sep = widths.map((w) => "-".repeat(w)).join(" ");
  return [fmtRow(header), sep, ...rows.map(fmtRow)].join("\n");
}