import { coerceItems, detectDataType } from "./classifier";
import type { DataItem, DataValueType } from "./types";

export interface ParsedFileColumn {
  name: string;
  detectedType: DataValueType;
  sampleValues: string[];
  rawValues: string[];
}

export interface ParsedUploadResult {
  fileName: string;
  format: "csv" | "tsv" | "json" | "txt";
  rowCount: number;
  columns: ParsedFileColumn[];
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses uploaded .csv, .tsv, .json, or .txt text into selectable columns
 * with automatic Integer / Decimal / String type detection.
 */
export function parseUploadedText(fileName: string, content: string): ParsedUploadResult {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error("Uploaded file is empty.");
  }

  // 1. JSON arrays of primitives or objects
  if (lower.endsWith(".json") || trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (typeof parsed[0] === "object" && parsed[0] !== null) {
          const keys = Object.keys(parsed[0] as Record<string, unknown>);
          const columns: ParsedFileColumn[] = keys.map((key) => {
            const rawValues = parsed
              .map((row) => String((row as Record<string, unknown>)[key] ?? "").trim())
              .filter(Boolean);
            return {
              name: key,
              detectedType: detectDataType(rawValues),
              sampleValues: rawValues.slice(0, 5),
              rawValues,
            };
          });
          return { fileName, format: "json", rowCount: parsed.length, columns };
        }
        const rawValues = parsed.map((v) => String(v).trim()).filter(Boolean);
        return {
          fileName,
          format: "json",
          rowCount: rawValues.length,
          columns: [
            {
              name: "Values",
              detectedType: detectDataType(rawValues),
              sampleValues: rawValues.slice(0, 5),
              rawValues,
            },
          ],
        };
      }
    } catch {
      // Fall through to plain text / CSV parsing if not valid JSON
    }
  }

  // 2. CSV / TSV multi-column tables
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const isTsv = lower.endsWith(".tsv") || (lines[0].includes("\t") && !lines[0].includes(","));
  const delimiter = isTsv ? "\t" : ",";

  if (lines.length >= 2 && lines[0].includes(delimiter)) {
    const firstRow = splitDelimitedLine(lines[0], delimiter);
    const secondRow = splitDelimitedLine(lines[1], delimiter);

    // Check if first row looks like column headers (non-numeric strings while second row has different values)
    const firstRowAllStrings = firstRow.every((cell) => !/^-?\d+(\.\d+)?$/.test(cell));
    const looksLikeTable = firstRow.length >= 2 && secondRow.length === firstRow.length;

    if (looksLikeTable) {
      const headers = firstRowAllStrings
        ? firstRow
        : firstRow.map((_, idx) => `Column ${idx + 1}`);
      const dataLines = firstRowAllStrings ? lines.slice(1) : lines;

      const columns: ParsedFileColumn[] = headers.map((header, colIdx) => {
        const rawValues = dataLines
          .map((line) => splitDelimitedLine(line, delimiter)[colIdx] ?? "")
          .map((v) => v.trim())
          .filter(Boolean);
        return {
          name: header || `Column ${colIdx + 1}`,
          detectedType: detectDataType(rawValues),
          sampleValues: rawValues.slice(0, 5),
          rawValues,
        };
      });

      return {
        fileName,
        format: isTsv ? "tsv" : "csv",
        rowCount: dataLines.length,
        columns,
      };
    }
  }

  // 3. Flat delimited text (comma, space, semicolon, or newline separated)
  const rawTokens = trimmed
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    fileName,
    format: lower.endsWith(".csv") ? "csv" : "txt",
    rowCount: rawTokens.length,
    columns: [
      {
        name: "Input Keys",
        detectedType: detectDataType(rawTokens),
        sampleValues: rawTokens.slice(0, 5),
        rawValues: rawTokens,
      },
    ],
  };
}

export function extractColumnItems(
  column: ParsedFileColumn,
  overrideType?: DataValueType
): { items: DataItem[]; dataType: DataValueType } {
  const dataType = overrideType ?? column.detectedType;
  return {
    items: coerceItems(column.rawValues, dataType),
    dataType,
  };
}
