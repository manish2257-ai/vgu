const mongoose = require("mongoose");

const feeSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true
    },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ["pending", "paid"],
      default: "pending"
    },
    paymentDate: { type: Date }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Fee", feeSchema);
