const mongoose = require("mongoose");
const ExamResult = require("../models/ExamResult");
const Student = require("../models/Student");

const ensureValidId = (id, res) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: "Invalid student id"
    });
    return false;
  }

  return true;
};

const ensureStudentAccess = async (req, res, studentId) => {
  if (!req.user || req.user.role !== "Student") {
    return true;
  }

  const student = await Student.findById(studentId).select("user");

  if (!student) {
    res.status(404).json({
      success: false,
      message: "Student not found"
    });
    return false;
  }

  if (!student.user || student.user.toString() !== req.user.id) {
    res.status(403).json({
      success: false,
      message: "You can only access your own results"
    });
    return false;
  }

  return true;
};

const normalizeMarks = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
};

const gradeFromPercentage = (percentage) => {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
};

const gradeFromMarks = (marks) => gradeFromPercentage(marks);

const formatResult = (result) => ({
  id: result._id.toString(),
  studentId: result.student.toString(),
  subject: result.subject,
  marks: result.marks,
  grade: gradeFromMarks(result.marks),
  createdAt: result.createdAt,
  updatedAt: result.updatedAt
});

const addExamMarks = async (req, res) => {
  try {
    const { studentId, subject, marks } = req.body || {};

    if (!studentId || !subject || marks === undefined) {
      return res.status(400).json({
        success: false,
        message: "studentId, subject, and marks are required"
      });
    }

    if (!ensureValidId(studentId, res)) {
      return undefined;
    }

    if (typeof subject !== "string" || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: "subject must be a non-empty string"
      });
    }

    const normalizedMarks = normalizeMarks(marks);
    if (normalizedMarks === null) {
      return res.status(400).json({
        success: false,
        message: "marks must be a number between 0 and 100"
      });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    const result = await ExamResult.create({
      student: studentId,
      subject: subject.trim(),
      marks: normalizedMarks
    });

    return res.status(201).json({
      success: true,
      message: "Marks added",
      data: { result: formatResult(result) }
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Marks already added for this student and subject"
      });
    }

    console.error("Add marks error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to add marks"
    });
  }
};

const getResultsByStudent = async (req, res) => {
  const { studentId } = req.params;

  if (!ensureValidId(studentId, res)) {
    return undefined;
  }

  const canAccess = await ensureStudentAccess(req, res, studentId);
  if (!canAccess) {
    return undefined;
  }

  const { subject } = req.query || {};
  const query = { student: studentId };

  if (subject) {
    if (typeof subject !== "string" || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: "subject must be a non-empty string"
      });
    }
    query.subject = subject.trim();
  }

  try {
    const results = await ExamResult.find(query).sort({ subject: 1 }).lean();

    const totalMarks = results.reduce((sum, item) => sum + item.marks, 0);
    const maxMarks = results.length * 100;
    const percentage =
      results.length === 0 ? 0 : Math.round((totalMarks / maxMarks) * 10000) / 100;

    return res.json({
      success: true,
      data: {
        results: results.map(formatResult),
        summary: {
          totalMarks,
          maxMarks,
          percentage,
          grade: gradeFromPercentage(percentage)
        }
      }
    });
  } catch (error) {
    console.error("Get results error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch results"
    });
  }
};

module.exports = {
  addExamMarks,
  getResultsByStudent
};
