import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/User.js";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

// Administrators are never created through the API, only with this script.
async function seedAdmin() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("ADMIN_EMAIL and ADMIN_PASSWORD must be set (see server/.env.example).");
    process.exit(1);
  }
  if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72) {
    console.error("ADMIN_PASSWORD must have at least 8 characters and at most 72 bytes.");
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await User.init();

    // Create the account, or replace the password and role of an existing one
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const user = (await User.findOne({ email })) ?? new User({ email });
    user.passwordHash = passwordHash;
    user.role = "admin";
    await user.save();

    console.log(`Administrator ${user.email} is ready.`);
  } catch (err) {
    console.error("seed-admin failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
