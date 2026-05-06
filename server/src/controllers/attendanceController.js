const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const Student = require("../models/Student");

const normalizeDate = (value) => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
};

const buildDateFilter = (date, from, to) => {
  const filter = {};

  if (date) {
    const normalized = normalizeDate(date);
    if (!normalized) {
      return { error: "date must be a valid date" };
    }
    const nextDay = new Date(normalized);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    filter.$gte = normalized;
    filter.$lt = nextDay;
    return { filter };
  }

  let hasRange = false;
  if (from) {
    const normalizedFrom = normalizeDate(from);
    if (!normalizedFrom) {
      return { error: "from must be a valid date" };
    }
    filter.$gte = normalizedFrom;
    hasRange = true;
  }

  if (to) {
    const normalizedTo = normalizeDate(to);
    if (!normalizedTo) {
      return { error: "to must be a valid date" };
    }
    const nextDay = new Date(normalizedTo);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    filter.$lt = nextDay;
    hasRange = true;
  }

  if (!hasRange) {
    return { filter: null };
  }

  return { filter };
};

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
      message: "You can only access your own attendance"
    });
    return false;
  }

  return true;
};

const formatAttendance = (attendance) => ({
  id: attendance._id.toString(),
  studentId: attendance.student.toString(),
  subject: attendance.subject,
  date: attendance.date.toISOString().slice(0, 10),
  status: attendance.status,
  createdAt: attendance.createdAt,
  updatedAt: attendance.updatedAt
});

const markAttendance = async (req, res) => {
  try {
    const { studentId, subject, date, status } = req.body || {};

    if (!studentId || !subject || !date || !status) {
      return res.status(400).json({
        success: false,
        message: "studentId, subject, date, and status are required"
      });
    }

    if (typeof subject !== "string" || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: "subject must be a non-empty string"
      });
    }

    if (!ensureValidId(studentId, res)) {
      return undefined;
    }

    const normalizedStatus = String(status).toLowerCase();

    if (!Object.prototype.hasOwnProperty.call({ present: true, absent: true }, normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "status must be present or absent"
      });
    }

    const normalizedDate = normalizeDate(date);
    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: "date must be a valid date"
      });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    const attendance = await Attendance.create({
      student: studentId,
      subject: subject.trim(),
      date: normalizedDate,
      status: normalizedStatus
    });

    return res.status(201).json({
      success: true,
      message: "Attendance marked",
      data: { attendance: formatAttendance(attendance) }
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance already marked for this student, subject, and date"
      });
    }

    console.error("Mark attendance error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to mark attendance"
    });
  }
};

const markAttendanceBulk = async (req, res) => {
  try {
    const { subject, date, records } = req.body || {};

    if (!subject || !date || !records) {
      return res.status(400).json({
        success: false,
        message: "subject, date, and records are required"
      });
    }

    if (typeof subject !== "string" || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: "subject must be a non-empty string"
      });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: "records must be a non-empty array"
      });
    }

    const normalizedDate = normalizeDate(date);
    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: "date must be a valid date"
      });
    }

    const errors = [];
    const normalizedRecords = [];
    const seenStudentIds = new Set();

    records.forEach((record, index) => {
      if (!record || typeof record !== "object") {
        errors.push({ index, message: "record must be an object" });
        return;
      }

      const { studentId, status } = record;
      if (!studentId) {
        errors.push({ index, field: "studentId", message: "studentId is required" });
        return;
      }

      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        errors.push({ index, field: "studentId", message: "studentId is invalid" });
        return;
      }

      if (seenStudentIds.has(studentId)) {
        errors.push({
          index,
          field: "studentId",
          message: "duplicate studentId in records"
        });
        return;
      }

      seenStudentIds.add(studentId);

      const normalizedStatus = String(status || "").toLowerCase();
      if (!Object.prototype.hasOwnProperty.call({ present: true, absent: true }, normalizedStatus)) {
        errors.push({ index, field: "status", message: "status must be present or absent" });
        return;
      }

      normalizedRecords.push({ studentId, status: normalizedStatus });
    });

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid attendance records",
        data: { errors }
      });
    }

    const uniqueStudentIds = normalizedRecords.map((record) => record.studentId);
    const students = await Student.find({ _id: { $in: uniqueStudentIds } })
      .select("_id")
      .lean();
    const existingIds = new Set(students.map((student) => student._id.toString()));
    const missingStudentIds = uniqueStudentIds.filter((id) => !existingIds.has(id));

    if (missingStudentIds.length > 0) {
      return res.status(404).json({
        success: false,
        message: "Some students were not found",
        data: { missingStudentIds }
      });
    }

    const docs = normalizedRecords.map((record) => ({
      student: record.studentId,
      subject: subject.trim(),
      date: normalizedDate,
      status: record.status
    }));

    try {
      const insertedDocs = await Attendance.insertMany(docs, { ordered: false });

      return res.status(201).json({
        success: true,
        message: "Bulk attendance marked",
        data: {
          total: docs.length,
          inserted: insertedDocs.length,
          skipped: 0
        }
      });
    } catch (error) {
      const writeErrors = error && error.writeErrors ? error.writeErrors : [];
      const inserted =
        (error &&
          error.result &&
          error.result.result &&
          typeof error.result.result.nInserted === "number" &&
          error.result.result.nInserted) ||
        (error && error.insertedDocs ? error.insertedDocs.length : 0);
      const duplicateCount = writeErrors.filter((err) => err.code === 11000).length;
      const otherErrors = writeErrors.filter((err) => err.code !== 11000).length;

      if (writeErrors.length > 0 && otherErrors === 0) {
        const skipped = duplicateCount;
        const total = docs.length;
        const message =
          inserted > 0
            ? "Bulk attendance marked with duplicates skipped"
            : "Attendance already marked for all records";

        return res.status(inserted > 0 ? 201 : 409).json({
          success: inserted > 0,
          message,
          data: { total, inserted, skipped }
        });
      }

      console.error("Bulk attendance error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to mark bulk attendance"
      });
    }
  } catch (error) {
    console.error("Bulk attendance error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to mark bulk attendance"
    });
  }
};

const getAttendanceByStudent = async (req, res) => {
  const { studentId } = req.params;

  if (!ensureValidId(studentId, res)) {
    return undefined;
  }

  const canAccess = await ensureStudentAccess(req, res, studentId);
  if (!canAccess) {
    return undefined;
  }

  const { subject, date, from, to, page, limit, sort } = req.query || {};
  const { filter, error } = buildDateFilter(date, from, to);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error
    });
  }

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

  if (filter) {
    query.date = filter;
  }

  const pageNumber = page === undefined ? 1 : Number(page);
  const limitNumber = limit === undefined ? 20 : Number(limit);

  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return res.status(400).json({
      success: false,
      message: "page must be a positive integer"
    });
  }

  if (!Number.isInteger(limitNumber) || limitNumber < 1 || limitNumber > 100) {
    return res.status(400).json({
      success: false,
      message: "limit must be an integer between 1 and 100"
    });
  }

  const sortDirection = sort ? String(sort).toLowerCase() : "desc";
  if (!Object.prototype.hasOwnProperty.call({ asc: true, desc: true }, sortDirection)) {
    return res.status(400).json({
      success: false,
      message: "sort must be asc or desc"
    });
  }

  const sortOrder = sortDirection === "asc" ? 1 : -1;
  const skip = (pageNumber - 1) * limitNumber;

  try {
    const [total, attendanceList] = await Promise.all([
      Attendance.countDocuments(query),
      Attendance.find(query)
        .sort({ date: sortOrder })
        .skip(skip)
        .limit(limitNumber)
        .lean()
    ]);

    return res.json({
      success: true,
      data: {
        attendance: attendanceList.map(formatAttendance),
        pagination: {
          page: pageNumber,
          limit: limitNumber,
          total,
          pages: total === 0 ? 0 : Math.ceil(total / limitNumber),
          sort: sortDirection
        }
      }
    });
  } catch (error) {
    console.error("Get attendance error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch attendance"
    });
  }
};

const getAttendancePercentage = async (req, res) => {
  const { studentId } = req.params;

  if (!ensureValidId(studentId, res)) {
    return undefined;
  }

  const canAccess = await ensureStudentAccess(req, res, studentId);
  if (!canAccess) {
    return undefined;
  }

  const { subject, date, from, to } = req.query || {};
  const { filter, error } = buildDateFilter(date, from, to);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error
    });
  }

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

  if (filter) {
    query.date = filter;
  }

  try {
    const [total, present] = await Promise.all([
      Attendance.countDocuments(query),
      Attendance.countDocuments({ ...query, status: "present" })
    ]);

    const percentage = total === 0 ? 0 : Math.round((present / total) * 10000) / 100;

    return res.json({
      success: true,
      data: {
        total,
        present,
        absent: total - present,
        percentage
      }
    });
  } catch (error) {
    console.error("Get attendance percentage error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to calculate attendance percentage"
    });
  }
};

module.exports = {
  markAttendance,
  markAttendanceBulk,
  getAttendanceByStudent,
  getAttendancePercentage
};
