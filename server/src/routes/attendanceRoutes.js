const express = require("express");
const {
  markAttendance,
  markAttendanceBulk,
  getAttendanceByStudent,
  getAttendancePercentage
} = require("../controllers/attendanceController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);

router.post("/", requireRole("Teacher", "Admin"), markAttendance);
router.post("/bulk", requireRole("Teacher", "Admin"), markAttendanceBulk);
router.get(
  "/student/:studentId",
  requireRole("Student", "Teacher", "Admin"),
  getAttendanceByStudent
);
router.get(
  "/student/:studentId/percentage",
  requireRole("Student", "Teacher", "Admin"),
  getAttendancePercentage
);

module.exports = router;
