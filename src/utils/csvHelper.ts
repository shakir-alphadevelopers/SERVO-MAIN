// src/utils/csvHelper.ts
// CSV parsing and export utilities with bulletproof error handling

import Papa from 'papaparse';
import { DataRow } from '../types';

// ============================================================================
// ERROR TYPES
// ============================================================================

export class CsvParseError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly userMessage: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'CsvParseError';
  }
}

// ============================================================================
// LIMITS
// ============================================================================

const CSV_LIMITS = {
  MAX_FILE_SIZE_MB: 10,
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10MB
  MAX_ROWS: 50000,
  MAX_COLUMNS: 100,
  MIN_COLUMNS: 2,
};

// ============================================================================
// PRE-VALIDATION (Before parsing)
// ============================================================================

/**
 * Pre-validate CSV text before parsing
 * Returns early errors for obvious issues
 */
export function preValidateCsv(csvText: string): { valid: boolean; error?: CsvParseError } {
  // Empty check
  if (!csvText || typeof csvText !== 'string') {
    return {
      valid: false,
      error: new CsvParseError(
        'Empty input',
        'CSV_EMPTY',
        'Please select a CSV file to upload.'
      ),
    };
  }

  const trimmed = csvText.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: new CsvParseError(
        'Empty after trim',
        'CSV_EMPTY',
        'The file appears to be empty.'
      ),
    };
  }

  // Size check
  const sizeBytes = new Blob([trimmed]).size;
  if (sizeBytes > CSV_LIMITS.MAX_FILE_SIZE_BYTES) {
    const sizeMB = (sizeBytes / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: new CsvParseError(
        `File too large: ${sizeMB}MB`,
        'CSV_TOO_LARGE',
        `Your file is ${sizeMB}MB. Maximum size is ${CSV_LIMITS.MAX_FILE_SIZE_MB}MB. Try exporting a shorter date range.`,
        { sizeBytes, limitBytes: CSV_LIMITS.MAX_FILE_SIZE_BYTES }
      ),
    };
  }

  // Basic structure check
  const lines = trimmed.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length < 2) {
    return {
      valid: false,
      error: new CsvParseError(
        'Not enough rows',
        'CSV_NO_DATA',
        'Your file needs at least a header row and one data row.'
      ),
    };
  }

  // Row count warning (not error, just log)
  if (lines.length > CSV_LIMITS.MAX_ROWS) {
    console.warn(`CSV has ${lines.length} rows, will truncate to ${CSV_LIMITS.MAX_ROWS}`);
  }

  return { valid: true };
}

// ============================================================================
// MAIN PARSER
// ============================================================================

export const parseCSV = (csvText: string): { data: DataRow[], excludedCount: number, warnings: string[] } => {
  const warnings: string[] = [];

  // Pre-validation
  const preCheck = preValidateCsv(csvText);
  if (!preCheck.valid && preCheck.error) {
    throw preCheck.error;
  }

  // Pre-process
  let textToProcess = csvText.trim();

  // Remove BOM if present
  if (textToProcess.charCodeAt(0) === 0xFEFF) {
    textToProcess = textToProcess.slice(1);
    warnings.push('File had encoding markers that were removed.');
  }

  // Remove null bytes (can cause issues)
  if (textToProcess.includes('\x00')) {
    textToProcess = textToProcess.replace(/\x00/g, '');
    warnings.push('File contained invalid characters that were removed.');
  }

  const lines = textToProcess.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length < 2) {
    throw new CsvParseError(
      'No data rows',
      'CSV_NO_DATA',
      'Your file only has headers but no data rows.'
    );
  }

  // Detect delimiter
  const firstLine = lines[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  let delimiter = ',';
  if (tabCount > commaCount && tabCount > semicolonCount) {
    delimiter = '\t';
  } else if (semicolonCount > commaCount) {
    delimiter = ';';
  }

  // Parse using PapaParse
  const result = Papa.parse(textToProcess, {
    header: true,
    delimiter: delimiter,
    skipEmptyLines: true,
    dynamicTyping: true,
    quoteChar: '"',
    transformHeader: (h) => h.trim(),
  });

  // Check for parsing errors
  if (result.errors.length > 0) {
    const mismatchErrors = result.errors.filter(e => e.type === 'FieldMismatch');
    const totalRows = result.data.length + mismatchErrors.length;

    // More than 30% errors = malformed file
    if (totalRows > 0 && (mismatchErrors.length / totalRows) > 0.3) {
      throw new CsvParseError(
        'Too many parsing errors',
        'CSV_MALFORMED',
        'Your file appears to be corrupted. Please re-export from Meta Ads Manager or check the file format.',
        { errorCount: mismatchErrors.length, totalRows }
      );
    }

    if (mismatchErrors.length > 0) {
      warnings.push(`${mismatchErrors.length} rows had formatting issues and may be incomplete.`);
    }
  }

  const allData = result.data as DataRow[];

  // Check column count
  const headers = Object.keys(allData[0] || {});
  if (headers.length < CSV_LIMITS.MIN_COLUMNS) {
    throw new CsvParseError(
      'Not enough columns',
      'CSV_TOO_FEW_COLUMNS',
      'Your file needs at least 2 columns. Make sure the correct delimiter is used.',
      { columns: headers.length }
    );
  }

  if (headers.length > CSV_LIMITS.MAX_COLUMNS) {
    warnings.push(`File has ${headers.length} columns. Only first ${CSV_LIMITS.MAX_COLUMNS} will be used.`);
  }

  // Filter out Summary/Total rows
  const cleanData: DataRow[] = [];
  let excludedCount = 0;

  for (const row of allData) {
    if (isSummaryRow(row)) {
      excludedCount++;
    } else {
      cleanData.push(sanitizeRow(row));
    }
  }

  if (cleanData.length === 0) {
    throw new CsvParseError(
      'No valid data rows',
      'CSV_ALL_SUMMARY',
      'All rows in your file appear to be summary rows. Please export raw data without totals.',
      { totalRows: allData.length, excludedCount }
    );
  }

  if (excludedCount > 0) {
    warnings.push(`${excludedCount} summary/total rows were excluded.`);
  }

  // Truncation warning
  if (cleanData.length > CSV_LIMITS.MAX_ROWS) {
    warnings.push(`File has ${cleanData.length} rows. Only first ${CSV_LIMITS.MAX_ROWS} will be analyzed.`);
  }

  return {
    data: cleanData.slice(0, CSV_LIMITS.MAX_ROWS),
    excludedCount,
    warnings
  };
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const isSummaryRow = (row: DataRow): boolean => {
  const values = Object.values(row);

  // Check for summary keywords
  for (const val of values) {
    if (typeof val === 'string') {
      const lower = val.toLowerCase();
      if (['total', 'grand total', 'results', 'summary', 'kopsumma', 'kopā'].includes(lower)) {
        return true;
      }
      if (lower.startsWith('results from')) return true;
    }
  }

  const keys = Object.keys(row);

  // Check for empty ID with spend (common pattern for totals)
  const spendKey = keys.find(k => /spend|cost|amount|summa/i.test(k));
  const hasSpend = spendKey && typeof row[spendKey] === 'number';
  const idKey = keys.find(k => /id/i.test(k) && !/guid|uuid|currency/i.test(k));

  if (hasSpend && idKey) {
    const idVal = row[idKey];
    if (!idVal || idVal === '0' || idVal === 0) return true;
  }

  return false;
};

/**
 * Sanitize row values to prevent JSON/display issues
 */
const sanitizeRow = (row: DataRow): DataRow => {
  const sanitized: DataRow = {};

  for (const [key, value] of Object.entries(row)) {
    if (value === undefined || value === null) {
      sanitized[key] = null;
    } else if (typeof value === 'number') {
      // Handle Infinity and NaN
      if (!isFinite(value)) {
        sanitized[key] = null;
      } else {
        sanitized[key] = value;
      }
    } else if (typeof value === 'string') {
      // Remove control characters
      sanitized[key] = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
};

// ============================================================================
// EXPORT UTILITIES
// ============================================================================

const escapeCsvField = (field: string | number | null | undefined): string => {
  if (field === null || field === undefined) return '';
  const strVal = String(field);
  if (strVal.includes(',') || strVal.includes('"') || strVal.includes('\n') || strVal.includes('\r')) {
    return `"${strVal.replace(/"/g, '""')}"`;
  }
  return strVal;
};

export const exportToCSV = (data: DataRow[]): string => {
  if (data.length === 0) return '';

  // Collect ALL unique headers from all rows (handles merging different CSV structures)
  const allHeaders = new Set<string>();
  data.forEach(row => {
    Object.keys(row).forEach(k => allHeaders.add(k));
  });
  const headers = Array.from(allHeaders);

  const csvRows = [
    headers.map(escapeCsvField).join(','),
    ...data.map(row => headers.map(fieldName => escapeCsvField(row[fieldName])).join(','))
  ];
  return csvRows.join('\n');
};

export const detectCurrency = (headers: string[]): string => {
  const joined = headers.join(' ').toUpperCase();
  if (joined.includes('(EUR)')) return 'EUR';
  if (joined.includes('(GBP)')) return 'GBP';
  if (joined.includes('(AUD)')) return 'AUD';
  if (joined.includes('(CAD)')) return 'CAD';
  if (joined.includes('(BRL)')) return 'BRL';
  if (joined.includes('(INR)')) return 'INR';
  if (joined.includes('(JPY)')) return 'JPY';
  return 'USD';
};

// ============================================================================
// FILE VALIDATION
// ============================================================================

/**
 * Validate file before reading (for drag & drop / file input)
 */
export const validateCsvFile = (file: File): { valid: boolean; error?: string } => {
  // Check file type
  const validTypes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
  const validExtensions = ['.csv', '.txt'];

  const hasValidType = validTypes.some(t => file.type.includes(t)) || file.type === '';
  const hasValidExtension = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));

  if (!hasValidType && !hasValidExtension) {
    return {
      valid: false,
      error: 'Please upload a CSV file (.csv extension).',
    };
  }

  // Check file size
  if (file.size > CSV_LIMITS.MAX_FILE_SIZE_BYTES) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File is too large (${sizeMB}MB). Maximum size is ${CSV_LIMITS.MAX_FILE_SIZE_MB}MB.`,
    };
  }

  // Check for empty file
  if (file.size === 0) {
    return {
      valid: false,
      error: 'The file is empty.',
    };
  }

  return { valid: true };
};
