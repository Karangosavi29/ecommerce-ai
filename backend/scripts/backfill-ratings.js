// Run once after upgrading: fills averageRating and numReviews from existing reviews.
import "dotenv/config";
import mongoose from "mongoose";
import { DB_NAME } from "../src/constants/constants.js";
import Product from "../src/models/product.model.js";
import Review from "../src/models/review.model.js";

await mongoose.connect(process.env.MONGODB_URI, { dbName: DB_NAME });
const totals = await Review.aggregate([
    { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
]);
for (const { _id, avg, count } of totals) {
    await Product.updateOne({ _id }, { $set: { averageRating: Math.round(avg * 10) / 10, numReviews: count } });
}
console.log(`Updated ${totals.length} product(s). Cached product pages refresh within 10 minutes.`);
await mongoose.disconnect();