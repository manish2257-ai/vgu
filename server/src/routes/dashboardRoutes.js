const express = require("express");
const { getDashboardOverview } = require("../controllers/dashboardController");
const { authMiddleware, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole("Admin"));

router.get("/overview", getDashboardOverview);

module.exports = router;
