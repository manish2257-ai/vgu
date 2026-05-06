const mongoose = require("mongoose");
const Faculty = require("../models/Faculty");

const normalizeEmail = (email) => email.trim().toLowerCase();

const formatFaculty = (faculty) => ({
  id: faculty._id.toString(),
  name: faculty.name,
  email: faculty.email,
  department: faculty.department,
  subjects: faculty.subjects,
  createdAt: faculty.createdAt,
  updatedAt: faculty.updatedAt
});

const parseSubjects = (value, { allowEmpty = false } = {}) => {
  if (!Array.isArray(value)) {
    return null;
  }

  const cleaned = value
    .map((subject) => (typeof subject === "string" ? subject.trim() : ""))
    .filter(Boolean);

  if (!allowEmpty && cleaned.length === 0) {
    return null;
  }

  return cleaned;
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
      message: "Invalid faculty id"
    });
    return false;
  }

  return true;
};

const createFaculty = async (req, res) => {
  try {
    const { name, department, subjects, email } = req.body || {};

    if (!name || !department || !email || subjects === undefined) {
      return res.status(400).json({
        success: false,
        message: "name, department, subjects, and email are required"
      });
    }

    const parsedSubjects = parseSubjects(subjects);
    if (!parsedSubjects) {
      return res.status(400).json({
        success: false,
        message: "subjects must be a non-empty array of strings"
      });
    }

    const faculty = await Faculty.create({
      name: name.trim(),
      department: department.trim(),
      subjects: parsedSubjects,
      email: normalizeEmail(email)
    });

    return res.status(201).json({
      success: true,
      message: "Faculty created",
      data: { faculty: formatFaculty(faculty) }
    });
  } catch (error) {
    const duplicateResponse = handleDuplicateKey(error, res);
    if (duplicateResponse) {
      return duplicateResponse;
    }

    console.error("Create faculty error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create faculty"
    });
  }
};

const getFacultyList = async (req, res) => {
  try {
    const facultyList = await Faculty.find().sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: { faculty: facultyList.map(formatFaculty) }
    });
  } catch (error) {
    console.error("Get faculty list error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch faculty"
    });
  }
};

const getFacultyById = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const faculty = await Faculty.findById(id);

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: "Faculty not found"
      });
    }

    return res.json({
      success: true,
      data: { faculty: formatFaculty(faculty) }
    });
  } catch (error) {
    console.error("Get faculty error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch faculty"
    });
  }
};

const updateFaculty = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const { name, department, subjects, email } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (department !== undefined) {
      updates.department = department.trim();
    }

    if (email !== undefined) {
      updates.email = normalizeEmail(email);
    }

    if (subjects !== undefined) {
      const parsedSubjects = parseSubjects(subjects, { allowEmpty: true });
      if (!parsedSubjects) {
        return res.status(400).json({
          success: false,
          message: "subjects must be an array of strings"
        });
      }
      updates.subjects = parsedSubjects;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const faculty = await Faculty.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: "Faculty not found"
      });
    }

    return res.json({
      success: true,
      message: "Faculty updated",
      data: { faculty: formatFaculty(faculty) }
    });
  } catch (error) {
    const duplicateResponse = handleDuplicateKey(error, res);
    if (duplicateResponse) {
      return duplicateResponse;
    }

    console.error("Update faculty error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update faculty"
    });
  }
};

const assignSubjects = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const { subjects } = req.body || {};
    const parsedSubjects = parseSubjects(subjects, { allowEmpty: true });

    if (!parsedSubjects) {
      return res.status(400).json({
        success: false,
        message: "subjects must be an array of strings"
      });
    }

    const faculty = await Faculty.findByIdAndUpdate(
      id,
      { subjects: parsedSubjects },
      { new: true, runValidators: true }
    );

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: "Faculty not found"
      });
    }

    return res.json({
      success: true,
      message: "Subjects assigned",
      data: { faculty: formatFaculty(faculty) }
    });
  } catch (error) {
    console.error("Assign subjects error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to assign subjects"
    });
  }
};

const deleteFaculty = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res)) {
    return undefined;
  }

  try {
    const faculty = await Faculty.findByIdAndDelete(id);

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: "Faculty not found"
      });
    }

    return res.json({
      success: true,
      message: "Faculty deleted",
      data: { faculty: formatFaculty(faculty) }
    });
  } catch (error) {
    console.error("Delete faculty error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete faculty"
    });
  }
};

module.exports = {
  createFaculty,
  getFacultyList,
  getFacultyById,
  updateFaculty,
  assignSubjects,
  deleteFaculty
};
