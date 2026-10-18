import dotenv from "dotenv";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { parse } from "csv-parse/sync";
import postgres, { type Sql } from "postgres";
import { normalizeBrn, normalizeDob, normalizeText } from "../lib/date";

dotenv.config({ path: ".env.local" });

export type ImportRow = {
  brn: string;
  dob: string;
  nameBn: string;
  nameEn: string;
  gender: string;
};

export type ImportSummary = {
  imported: number;
  updated: number;
  skipped: number;
  invalidDate: number;
  invalidBrn: number;
  duplicates: number;
};

function getField(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined) return String(value ?? "");
  }
  return "";
}

export function prepareImportRows(rawRows: Array<Record<string, unknown>>) {
  const validRows: ImportRow[] = [];
  const summary: ImportSummary = {
    imported: 0,
    updated: 0,
    skipped: 0,
    invalidDate: 0,
    invalidBrn: 0,
    duplicates: 0,
  };
  const seen = new Set<string>();

  for (const row of rawRows) {
    if (!row || Object.values(row).every((value) => String(value ?? "").trim() === "")) {
      summary.skipped += 1;
      continue;
    }

    const brn = normalizeBrn(getField(row, ["BRN", "brn"]));
    if (!brn) {
      summary.invalidBrn += 1;
      summary.skipped += 1;
      continue;
    }

    if (seen.has(brn)) {
      summary.duplicates += 1;
      continue;
    }
    seen.add(brn);

    const dob = normalizeDob(getField(row, ["DOB", "dob"]));
    if (!dob) {
      summary.invalidDate += 1;
      summary.skipped += 1;
      continue;
    }

    const nameBn = normalizeText(getField(row, ["বাংলা নাম", "name_bn", "nameBn"]));
    const nameEn = normalizeText(getField(row, ["English Name", "name_en", "nameEn"]));
    const genderValue = normalizeText(getField(row, ["Gender", "gender"])).toLowerCase();
    const gender = genderValue === "male" || genderValue === "m" ? "male" : genderValue === "female" || genderValue === "f" ? "female" : genderValue === "other" || genderValue === "o" ? "other" : genderValue;

    validRows.push({ brn, dob, nameBn, nameEn, gender });
  }

  return { rows: validRows, summary };
}

export async function importCsvFile(filePath: string, sqlClient: Sql) {
  const fileContents = fs.readFileSync(filePath, "utf8");
  const parsedRows = parse(fileContents, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<Record<string, unknown>>;

  const { rows, summary } = prepareImportRows(parsedRows);

  for (let index = 0; index < rows.length; index += 500) {
    const batch = rows.slice(index, index + 500);
    const brns = batch.map((row) => row.brn);
    const existing = new Set(
      (await sqlClient<{ brn: string }[]>`SELECT brn FROM birth_records WHERE brn = ANY(${brns})`).map((item) => item.brn),
    );

    await sqlClient.begin(async (tx) => {
      for (const row of batch) {
        if (existing.has(row.brn)) {
          summary.updated += 1;
          await tx`UPDATE birth_records SET dob = ${row.dob}, name_bn = ${row.nameBn}, name_en = ${row.nameEn}, gender = ${row.gender} WHERE brn = ${row.brn}`;
        } else {
          summary.imported += 1;
          await tx`INSERT INTO birth_records (brn, dob, name_bn, name_en, gender) VALUES (${row.brn}, ${row.dob}, ${row.nameBn}, ${row.nameEn}, ${row.gender})`;
          existing.add(row.brn);
        }
      }
    });
  }

  return summary;
}

export async function runImport(csvPath: string) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing. Set it in .env.local.");

  const sqlClient = postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 15 });

  try {
    const summary = await importCsvFile(csvPath, sqlClient);
    console.log(JSON.stringify({ file: csvPath, ...summary }, null, 2));
    return summary;
  } finally {
    await sqlClient.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const csvPath = process.argv[2] ?? process.env.CSV_PATH ?? "./data/birth_records.csv";
  runImport(csvPath).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
