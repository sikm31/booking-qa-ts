import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';

/** Читает CSV с заголовком в массив объектов. Аналог @CsvFileSource из JUnit. */
export function readCsv<T extends Record<string, string>>(relativePath: string): T[] {
  const content = fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
  return parse(content, { columns: true, skip_empty_lines: true }) as T[];
}
