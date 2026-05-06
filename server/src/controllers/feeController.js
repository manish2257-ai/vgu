const mongoose = require("mongoose");
const Fee = require("../models/Fee");
const Student = require("../models/Student");

const normalizeDate = (value) => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
};

const ensureValidId = (id, res, label) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: `Invalid ${label} id`
    });
    return false;
  }

  return true;
};

const ensureStudentExists = async (studentId, res) => {
  const student = await Student.findById(studentId);

  if (!student) {
    res.status(404).json({
      success: false,
      message: "Student not found"
    });
    return null;
  }

  return student;
};

const normalizeStatus = (value) => String(value || "").toLowerCase();

const formatFee = (fee) => ({
  id: fee._id.toString(),
  studentId: fee.student.toString(),
  amount: fee.amount,
  status: fee.status,
  paymentDate: fee.paymentDate ? fee.paymentDate.toISOString() : null,
  createdAt: fee.createdAt,
  updatedAt: fee.updatedAt
});

const createFee = async (req, res) => {
  try {
    const { studentId, amount, status, paymentDate } = req.body || {};

    if (!studentId || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: "studentId and amount are required"
      });
    }

    if (!ensureValidId(studentId, res, "student")) {
      return undefined;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "amount must be a positive number"
      });
    }

    const normalizedStatus = status ? normalizeStatus(status) : "pending";
    if (!Object.prototype.hasOwnProperty.call({ pending: true, paid: true }, normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "status must be pending or paid"
      });
    }

    const student = await ensureStudentExists(studentId, res);
    if (!student) {
      return undefined;
    }

    let normalizedPaymentDate = null;
    if (normalizedStatus === "paid") {
      normalizedPaymentDate = paymentDate ? normalizeDate(paymentDate) : new Date();
      if (!normalizedPaymentDate) {
        return res.status(400).json({
          success: false,
          message: "paymentDate must be a valid date"
        });
      }
    } else if (paymentDate) {
      return res.status(400).json({
        success: false,
        message: "paymentDate is only allowed when status is paid"
      });
    }

    const fee = await Fee.create({
      student: studentId,
      amount: numericAmount,
      status: normalizedStatus,
      paymentDate: normalizedPaymentDate
    });

    return res.status(201).json({
      success: true,
      message: "Fee record created",
      data: { fee: formatFee(fee) }
    });
  } catch (error) {
    console.error("Create fee error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create fee record"
    });
  }
};

const updateFeeStatus = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res, "fee")) {
    return undefined;
  }

  try {
    const { status, paymentDate } = req.body || {};

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "status is required"
      });
    }

    const normalizedStatus = normalizeStatus(status);
    if (!Object.prototype.hasOwnProperty.call({ pending: true, paid: true }, normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "status must be pending or paid"
      });
    }

    let normalizedPaymentDate = null;
    if (normalizedStatus === "paid") {
      normalizedPaymentDate = paymentDate ? normalizeDate(paymentDate) : new Date();
      if (!normalizedPaymentDate) {
        return res.status(400).json({
          success: false,
          message: "paymentDate must be a valid date"
        });
      }
    }

    const fee = await Fee.findByIdAndUpdate(
      id,
      {
        status: normalizedStatus,
        paymentDate: normalizedPaymentDate
      },
      { new: true }
    );

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: "Fee record not found"
      });
    }

    return res.json({
      success: true,
      message: "Fee status updated",
      data: { fee: formatFee(fee) }
    });
  } catch (error) {
    console.error("Update fee status error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update fee status"
    });
  }
};

const getFeeHistory = async (req, res) => {
  const { studentId } = req.params;

  if (!ensureValidId(studentId, res, "student")) {
    return undefined;
  }

  try {
    const student = await ensureStudentExists(studentId, res);
    if (!student) {
      return undefined;
    }

    const fees = await Fee.find({ student: studentId }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: { fees: fees.map(formatFee) }
    });
  } catch (error) {
    console.error("Get fee history error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch fee history"
    });
  }
};

const getFeeReceipt = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res, "fee")) {
    return undefined;
  }

  try {
    const fee = await Fee.findById(id).populate("student");

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: "Fee record not found"
      });
    }

    const student = fee.student;

    return res.json({
      success: true,
      data: {
        receipt: {
          receiptId: fee._id.toString(),
          issuedAt: new Date().toISOString(),
          student: student
            ? {
                id: student._id.toString(),
                name: student.name,
                email: student.email,
                rollNumber: student.rollNumber,
                course: student.course,
                year: student.year
              }
            : null,
          amount: fee.amount,
          status: fee.status,
          paymentDate: fee.paymentDate ? fee.paymentDate.toISOString() : null,
          createdAt: fee.createdAt
        }
      }
    });
  } catch (error) {
    console.error("Get fee receipt error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to generate receipt"
    });
  }
};

module.exports = {
  createFee,
  updateFeeStatus,
  getFeeHistory,
  getFeeReceipt
};
