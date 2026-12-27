/**
 * Escapes a single cell for RFC-4180 CSV output and neutralizes spreadsheet
 * formula injection (leading =, +, -, @, tab, or carriage return).
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text =
    Array.isArray(value)
      ? value.join("; ")
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function rowsToCsv(
  rows: Array<Record<string, unknown>>,
  columns?: string[],
): string {
  if (rows.length === 0) {
    return columns ? `${columns.join(",")}\n` : "";
  }

  const headers = columns ?? Object.keys(rows[0] ?? {});
  const headerLine = headers.map((header) => escapeCsvCell(header)).join(",");
  const dataLines = rows.map((row) =>
    headers.map((header) => escapeCsvCell(row[header])).join(","),
  );

  return `${[headerLine, ...dataLines].join("\n")}\n`;
}
