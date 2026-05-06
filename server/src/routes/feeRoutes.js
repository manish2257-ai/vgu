const express = require("express");
const {
  createFee,
  updateFeeStatus,
  getFeeHistory,
  getFeeReceipt
} = require("../controllers/feeController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole("Admin"));

router.post("/", createFee);
router.patch("/:id/status", updateFeeStatus);
router.get("/student/:studentId", getFeeHistory);
router.get("/:id/receipt", getFeeReceipt);

module.exports = router;
