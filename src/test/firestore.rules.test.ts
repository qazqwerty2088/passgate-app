import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rulesPath = path.resolve(process.cwd(), "firestore.rules");
const rulesSource = fs.readFileSync(rulesPath, "utf8");

describe("passgate Firestore security rules invariants (Dirty Dozen audit)", () => {
  it("uses rules_version 2 and starts with global default-deny", () => {
    expect(rulesSource).toContain("rules_version = '2';");
    expect(rulesSource).toContain("match /{document=**}");
    expect(rulesSource).toContain("allow read, write: if false;");
  });

  it("restricts initial /users/{userId} creation strictly to credits == 1 and no pass fields", () => {
    expect(rulesSource).toContain("incoming().credits == 1");
    expect(rulesSource).toContain("!('passExpiresAt' in incoming())");
    expect(rulesSource).toContain("!('hasPremium' in incoming())");
    expect(rulesSource).toContain("!('dailyPassCount' in incoming())");
    expect(rulesSource).toContain("isVerifiedOwner(userId)");
  });

  it("prevents browser DevTools tampering with credits or passExpiresAt and restricts approvals to isAdmin()", () => {
    expect(rulesSource).toContain("incoming().credits == existing().credits");
    expect(rulesSource).toContain(
      "incoming().get('passExpiresAt', 0) == existing().get('passExpiresAt', 0)",
    );
    expect(rulesSource).toContain(
      "incoming().get('hasPremium', false) == existing().get('hasPremium', false)",
    );
    expect(rulesSource).toContain(
      "incoming().diff(existing()).affectedKeys().hasOnly(['displayName', 'updatedAt'])",
    );
    expect(rulesSource).toContain(
      "incoming().diff(existing()).affectedKeys().hasOnly(['credits', 'passExpiresAt', 'hasPremium', 'updatedAt'])",
    );
  });

  it("enforces payment_requests price matching, pending creation, and atomic approval", () => {
    expect(rulesSource).toContain("match /payment_requests/{requestId}");
    expect(rulesSource).toContain(
      "(data.planType == 'credit_pack' && data.amount == 825)",
    );
    expect(rulesSource).toContain(
      "(data.planType == 'seven_day_pass' && data.amount == 2500)",
    );
    expect(rulesSource).toContain(
      "(data.planType == 'premium' && data.amount == 200)",
    );
    expect(rulesSource).toContain("incoming().status == 'pending'");
    expect(rulesSource).toContain(
      "getAfter(/databases/$(database)/documents/users/$(existing().uid)).data.updatedAt == request.time",
    );
  });

  it("blocks shadow fields, cross-user reads, list scraping, and unverified timestamps", () => {
    expect(rulesSource).toContain("allow list: if false;");
    expect(rulesSource).toContain("data.keys().hasOnly");
    expect(rulesSource).toContain("request.auth.token.email_verified == true");
    expect(rulesSource).toContain("request.time");
    expect(rulesSource).toContain("isValidId(userId)");
  });
});
