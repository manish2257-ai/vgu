const express = require("express");
const {
  createNotification,
  listNotifications,
  listMyNotifications,
  updateReadStatus
} = require("../controllers/notificationController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);

router.post("/", requireRole("Admin"), createNotification);
router.get("/", requireRole("Admin"), listNotifications);
router.get("/my", listMyNotifications);
router.patch("/:id/read", updateReadStatus);

module.exports = router;
