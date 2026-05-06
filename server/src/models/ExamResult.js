const mongoose = require("mongoose");

const examResultSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true
    },
    subject: { type: String, required: true, trim: true, index: true },
    marks: { type: Number, required: true, min: 0, max: 100 }
  },
  { timestamps: true }
);

examResultSchema.index({ student: 1, subject: 1 }, { unique: true });

module.exports = mongoose.model("ExamResult", examResultSchema);
