const express = require("express");
const { addExamMarks, getResultsByStudent } = require("../controllers/resultController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);

router.post("/", requireRole("Teacher", "Admin"), addExamMarks);
router.get(
  "/student/:studentId",
  requireRole("Student", "Teacher", "Admin"),
  getResultsByStudent
);

module.exports = router;
