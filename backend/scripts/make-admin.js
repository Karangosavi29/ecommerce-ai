// Usage: npm run make-admin -- you@example.com   (sign up on the site first)
import "dotenv/config";
import mongoose from "mongoose";
import { DB_NAME } from "../src/constants/constants.js";
import User from "../src/models/user.model.js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
    console.error("Usage: npm run make-admin -- you@example.com");
    process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI, { dbName: DB_NAME });
const { matchedCount } = await User.updateOne({ email }, { $set: { role: "admin" } });
console.log(matchedCount ? `${email} is now an admin.` : `No account found for ${email}. Sign up first.`);
await mongoose.disconnect();
process.exit(matchedCount ? 0 : 1);