#!/usr/bin/env node

/**
 * Break-glass recovery: clears an account's two-factor configuration and
 * revokes all of its sessions. The next sign-in then forces enrollment again,
 * starting with an email code to the registered address.
 *
 * This is NOT a bypass: it needs shell access to the server plus database
 * credentials, and it does not sign anyone in. Use it when the authenticator
 * and every recovery code are lost, or after rotating MFA_ENCRYPTION_KEY.
 *
 * Usage: node scripts/reset-admin-2fa.js <email>
 */

const mongoose = require("mongoose");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) {
    console.error("Usage: node scripts/reset-admin-2fa.js <email>");
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.DATABASE_NAME });
  const users = mongoose.connection.collection("users");
  const res = await users.updateOne(
    { email },
    {
      $set: {
        "twoFactor.enabled": false,
        "twoFactor.method": null,
        "twoFactor.totpSecretEnc": null,
        "twoFactor.totpLastStep": null,
        "twoFactor.recoveryCodes": [],
        "twoFactor.enabledAt": null,
        "twoFactor.methodChangedAt": new Date(),
        "twoFactor.recoveryCodesGeneratedAt": null,
      },
      $inc: { sessionVersion: 1 },
    }
  );
  const user = await users.findOne({ email }, { projection: { _id: 1 } });
  if (user) {
    await mongoose.connection
      .collection("authchallenges")
      .updateMany({ userId: user._id, status: { $in: ["pending", "verified"] } }, { $set: { status: "consumed" } });
  }
  await mongoose.disconnect();

  if (res.matchedCount === 0) {
    console.error("No user with that email.");
    process.exit(2);
  }
  console.log("Two-factor reset. All sessions revoked. Next sign-in will require enrollment.");
}

main().catch((err) => {
  console.error("Reset failed:", err.message);
  process.exit(1);
});
