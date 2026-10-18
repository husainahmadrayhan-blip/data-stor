import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { normalizeBrn, normalizeDob } from "../lib/date";
import { prepareImportRows } from "../scripts/import-csv";

describe("normalizeDob", () => {
  it("accepts valid ISO and local date formats", () => {
    assert.equal(normalizeDob("2024-02-29"), "2024-02-29");
    assert.equal(normalizeDob("29/02/2024"), "2024-02-29");
    assert.equal(normalizeDob("29-02-2024"), "2024-02-29");
    assert.equal(normalizeDob("31/12/1999"), "1999-12-31");
  });

  it("rejects invalid dates and malformed values", () => {
    assert.equal(normalizeDob("31/02/2024"), null);
    assert.equal(normalizeDob("2023-02-29"), null);
    assert.equal(normalizeDob("29-02-1900"), null);
    assert.equal(normalizeDob(""), null);
    assert.equal(normalizeDob("2024-13-01"), null);
    assert.equal(normalizeDob("99/99/9999"), null);
    assert.equal(normalizeDob("2024/02/29"), null);
  });

  it("accepts leap years only for valid calendar dates", () => {
    assert.equal(normalizeDob("29/02/2024"), "2024-02-29");
    assert.equal(normalizeDob("29-02-2024"), "2024-02-29");
    assert.equal(normalizeDob("29/02/1900"), null);
  });
});

describe("normalizeBrn", () => {
  it("keeps only 17-digit BRNs and rejects short or malformed values", () => {
    assert.equal(normalizeBrn("12345678901234567"), "12345678901234567");
    assert.equal(normalizeBrn("1234567890123456"), null);
    assert.equal(normalizeBrn("123456789012345678"), null);
    assert.equal(normalizeBrn("abc12345678901234"), null);
    assert.equal(normalizeBrn(""), null);
  });
});

describe("prepareImportRows", () => {
  it("deduplicates BRNs and counts invalid rows accurately", () => {
    const { rows, summary } = prepareImportRows([
      { BRN: "12345678901234567", DOB: "29/02/2024", "বাংলা নাম": "আব্দুল", "English Name": "Abdul", Gender: "male" },
      { BRN: "12345678901234567", DOB: "29/02/2024", "বাংলা নাম": "আব্দুল", "English Name": "Abdul", Gender: "male" },
      { BRN: "", DOB: "29/02/2024", "বাংলা নাম": "Empty", "English Name": "Empty", Gender: "male" },
      { BRN: "12345678901234568", DOB: "31/02/2024", "বাংলা নাম": "X", "English Name": "X", Gender: "male" },
      { BRN: "12345678901234569", DOB: "", "বাংলা নাম": "Y", "English Name": "Y", Gender: "male" },
      { BRN: "1234567890123456A", DOB: "20/01/2000", "বাংলা নাম": "Z", "English Name": "Z", Gender: "male" },
      { BRN: "12345678901234570", DOB: "01-12-2001", "বাংলা নাম": "", "English Name": "John", Gender: "male" },
    ]);

    assert.equal(rows.length, 2);
    assert.equal(summary.duplicates, 1);
    assert.equal(summary.invalidBrn, 2);
    assert.equal(summary.invalidDate, 2);
    assert.equal(summary.skipped, 4);
    assert.equal(rows[0]?.brn, "12345678901234567");
    assert.equal(rows[1]?.dob, "2001-12-01");
  });

  it("accepts empty name and gender fields without failing the row", () => {
    const { rows, summary } = prepareImportRows([
      { BRN: "12345678901234571", DOB: "15/06/1983", "বাংলা নাম": "", "English Name": "", Gender: "" },
      { BRN: "12345678901234572", DOB: "15-06-1983", "বাংলা নাম": "", "English Name": "", Gender: "" },
    ]);

    assert.equal(rows.length, 2);
    assert.equal(summary.skipped, 0);
    assert.equal(rows[0]?.nameBn, "");
    assert.equal(rows[1]?.dob, "1983-06-15");
  });
});
