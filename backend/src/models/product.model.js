import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
    {
        name: {
            type:     String,
            required: [true, "Product name is required"],
            trim:     true,
        },
        description: {
            type:     String,
            required: [true, "Description is required"],
        },
        price: {
            type:     Number,
            required: [true, "Price is required"],
            min:      [0, "Price cannot be negative"],
        },
        mrp: {
            type:    Number,
            min:     [0, "MRP cannot be negative"],
            default: null,
        },
        specifications: [
            {
                key: {
                    type: String,
                    required: true,
                    trim: true,
                },
                value: {
                    type: String,
                    required: true,
                    trim: true,
                },
                _id: false,
            },
        ],
        stock: {
            type:    Number,
            required:[true, "Stock is required"],
            min:     [0, "Stock cannot be negative"],
            default: 0,
        },
        category: {
            type:     String,
            required: [true, "Category is required"],
            trim:     true,
            lowercase:true,
        },
        imageUrl: {
            type:    String,
            default: "",
        },
        cloudinaryId: {
            type:    String,
            default: "",
        },
        images: [
            {
                url: {
                    type: String,
                    required: true,
                },
                cloudinaryId: {
                    type: String,
                    default: "",
                },
                _id: false,
            },
        ],
        averageRating: { type: Number, default: 0 },
        numReviews: { type: Number, default: 0 },
        isActive: {
            type:    Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

productSchema.index({ name: "text", description: "text", category: "text" });

productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, category: 1, price: 1 });

export default mongoose.model("Product", productSchema);