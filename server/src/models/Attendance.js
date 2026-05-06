const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true
    },
    subject: { type: String, required: true, trim: true, index: true },
    date: { type: Date, required: true, index: true },
    status: {
      type: String,
      required: true,
      enum: ["present", "absent"],
      default: "present"
    }
  },
  { timestamps: true }
);

attendanceSchema.index({ student: 1, subject: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
