const express = require("express");
const {
  createFaculty,
  getFacultyList,
  getFacultyById,
  updateFaculty,
  assignSubjects,
  deleteFaculty
} = require("../controllers/facultyController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole("Admin"));

router.post("/", createFaculty);
router.get("/", getFacultyList);
router.get("/:id", getFacultyById);
router.put("/:id", updateFaculty);
router.patch("/:id/subjects", assignSubjects);
router.delete("/:id", deleteFaculty);

module.exports = router;
