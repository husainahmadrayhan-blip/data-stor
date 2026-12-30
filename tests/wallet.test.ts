import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  MAX_WALLET_CREDIT,
  MAX_WALLET_BALANCE,
  maskBrn,
  parseRecordId,
  presentSearchRecord,
  validateCreditInput,
} from "../lib/wallet";

describe("wallet unlock policy", () => {
  it("uses only the price supplied by the central service configuration", () => {
    const row = { id: 1, brn: "12345678901234567", dob: "2000-01-02", bn: "Test", en: "Test", gender: "male" };
    assert.equal(presentSearchRecord(row, false).price, 0);
    assert.equal(presentSearchRecord(row, false, 7).price, 7);
  });

  it("masks all but the last four digits of the BRN", () => {
    assert.equal(maskBrn("12345678901234567"), "•••••••••••••4567");
  });

  it("does not serialize a locked record's BRN", () => {
    const result = presentSearchRecord({
      id: 4,
      brn: "12345678901234567",
      dob: "2000-01-02",
      bn: "Sample",
      en: "Example",
      gender: "male",
    }, false);
    assert.equal("brn" in result, false);
    assert.equal(result.maskedBrn, "•••••••••••••4567");
  });

  it("returns a full BRN in search data only after the current user has unlocked it", () => {
    const result = presentSearchRecord({
      id: 4,
      brn: "12345678901234567",
      dob: "2000-01-02",
      bn: "Sample",
      en: "Example",
      gender: "male",
    }, true);
    assert.equal("brn" in result ? result.brn : null, "12345678901234567");
    assert.equal(result.unlocked, true);
  });

  it("accepts only positive safe record identifiers", () => {
    assert.equal(parseRecordId("1"), 1);
    assert.equal(parseRecordId("9007199254740992"), null);
    assert.equal(parseRecordId("0"), null);
    assert.equal(parseRecordId("-1"), null);
    assert.equal(parseRecordId("1.2"), null);
    assert.equal(parseRecordId("1e2"), null);
  });
});

describe("admin wallet credit validation", () => {
  const validInput = {
    userId: 12,
    amount: 250,
    reason: "approved service credit",
    idempotencyKey: "d0e1f2a3-b4c5-4678-9abc-def012345678",
  };

  it("accepts a bounded whole-taka credit with a reason and UUID key", () => {
    assert.deepEqual(validateCreditInput(validInput), validInput);
    assert.equal(MAX_WALLET_CREDIT, 100_000);
    assert.equal(MAX_WALLET_BALANCE, 2_000_000_000);
  });

  it("rejects malformed, forged, negative, fractional, and excessive credit requests", () => {
    assert.equal(validateCreditInput(null), null);
    assert.equal(validateCreditInput({ ...validInput, amount: 0 }), null);
    assert.equal(validateCreditInput({ ...validInput, amount: -1 }), null);
    assert.equal(validateCreditInput({ ...validInput, amount: 0.5 }), null);
    assert.equal(validateCreditInput({ ...validInput, amount: MAX_WALLET_CREDIT + 1 }), null);
    assert.equal(validateCreditInput({ ...validInput, amount: "300" }), null);
    assert.equal(validateCreditInput({ ...validInput, userId: "12" }), null);
    assert.equal(validateCreditInput({ ...validInput, reason: "  " }), null);
    assert.equal(validateCreditInput({ ...validInput, idempotencyKey: "retry" }), null);
    assert.equal(validateCreditInput({ ...validInput, price: 1 })?.amount, validInput.amount);
  });
});
