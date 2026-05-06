const mongoose = require("mongoose");
const Student = require("../models/Student");
const User = require("../models/User");

const normalizeEmail = (email) => email.trim().toLowerCase();

const formatStudent = (student) => ({
  id: student._id.toString(),
  name: student.name,
  email: student.email,
  course: student.course,
  year: student.year,
  rollNumber: student.rollNumber,
  userId: student.user ? student.user.toString() : null,
  createdAt: student.createdAt,
  updatedAt: student.updatedAt
});

const parseYear = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return null;
  }

  return parsed;
};

const handleDuplicateKey = (error, res) => {
  if (error && error.code === 11000) {
    const duplicateField =
      Object.keys(error.keyPattern || {})[0] ||
      Object.keys(error.keyValue || {})[0] ||
      "field";

    return res.status(409).json({
      success: false,
      message: `${duplicateField} already exists`
    });
  }

  return null;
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

const ensureUserExists = async (userId, res) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    res.status(400).json({
      success: false,
      message: "Invalid user id"
    });
    return false;
  }

  const user = await User.findById(userId);
  if (!user) {
    res.status(404).json({
      success: false,
      message: "User not found"
    });
    return false;
  }

  if (user.role !== "Student") {
    res.status(400).json({
      success: false,
      message: "User role must be Student"
    });
    return false;
  }

  return true;
};

const createStudent = async (req, res) => {
  try {
    const { name, email, course, year, rollNumber, userId } = req.body || {};

    if (!name || !email || !course || !rollNumber || year === undefined) {
      return res.status(400).json({
        success: false,
        message: "name, email, course, year, and roll number are required"
      });
    }

    const parsedYear = parseYear(year);
    if (parsedYear === null) {
      return res.status(400).json({
        success: false,
        message: "year must be a positive number"
      });
    }

    if (userId !== undefined) {
      const canLink = await ensureUserExists(userId, res);
      if (!canLink) {
        return undefined;
      }
    }

    const studentData = {
      name: name.trim(),
      email: normalizeEmail(email),
      course: course.trim(),
      year: parsedYear,
      rollNumber: rollNumber.trim()
    };

    if (userId !== undefined) {
      studentData.user = userId;
    }

    const student = await Student.create(studentData);

    return res.status(201).json({
      success: true,
      message: "Student created",
      data: { student: formatStudent(student) }
    });
  } catch (error) {
    const duplicateResponse = handleDuplicateKey(error, res);
    if (duplicateResponse) {
      return duplicateResponse;
    }

    console.error("Create student error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create student"
    });
  }
};

const getStudents = async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: { students: students.map(formatStudent) }
    });
  } catch (error) {
    console.error("Get students error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch students"
    });
  }
};

const getStudentById = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const student = await Student.findById(id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    return res.json({
      success: true,
      data: { student: formatStudent(student) }
    });
  } catch (error) {
    console.error("Get student error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch student"
    });
  }
};

const updateStudent = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const { name, email, course, year, rollNumber, userId } = req.body || {};
    const updates = {};
    const unset = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (email !== undefined) {
      updates.email = normalizeEmail(email);
    }

    if (course !== undefined) {
      updates.course = course.trim();
    }

    if (rollNumber !== undefined) {
      updates.rollNumber = rollNumber.trim();
    }

    if (userId !== undefined) {
      if (userId === null) {
        unset.user = "";
      } else {
        const canLink = await ensureUserExists(userId, res);
        if (!canLink) {
          return undefined;
        }
        updates.user = userId;
      }
    }

    if (year !== undefined) {
      const parsedYear = parseYear(year);
      if (parsedYear === null) {
        return res.status(400).json({
          success: false,
          message: "year must be a positive number"
        });
      }
      updates.year = parsedYear;
    }

    if (Object.keys(updates).length === 0 && Object.keys(unset).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const updateOps = {};
    if (Object.keys(updates).length > 0) {
      updateOps.$set = updates;
    }
    if (Object.keys(unset).length > 0) {
      updateOps.$unset = unset;
    }

    const student = await Student.findByIdAndUpdate(id, updateOps, {
      new: true,
      runValidators: true
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    return res.json({
      success: true,
      message: "Student updated",
      data: { student: formatStudent(student) }
    });
  } catch (error) {
    const duplicateResponse = handleDuplicateKey(error, res);
    if (duplicateResponse) {
      return duplicateResponse;
    }

    console.error("Update student error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update student"
    });
  }
};

const deleteStudent = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const student = await Student.findByIdAndDelete(id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    return res.json({
      success: true,
      message: "Student deleted",
      data: { student: formatStudent(student) }
    });
  } catch (error) {
    console.error("Delete student error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete student"
    });
  }
};

module.exports = {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent
};
