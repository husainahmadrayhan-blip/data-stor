import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasRegistrationNumberSearchParam } from "../lib/search";

describe("search criteria", () => {
  it("rejects BRN and BRC query parameters regardless of case", () => {
    assert.equal(hasRegistrationNumberSearchParam(new URLSearchParams("brn=12345678901234567")), true);
    assert.equal(hasRegistrationNumberSearchParam(new URLSearchParams("BRC=12345678901234567")), true);
    assert.equal(hasRegistrationNumberSearchParam(new URLSearchParams("BrN=")), true);
  });

  it("allows name, date, and gender search parameters", () => {
    assert.equal(hasRegistrationNumberSearchParam(new URLSearchParams("bn=Sample&dob=2000-01-02&gender=male")), false);
    assert.equal(hasRegistrationNumberSearchParam(new URLSearchParams()), false);
  });
});
