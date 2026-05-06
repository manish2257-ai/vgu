const express = require("express");

const router = express.Router();

router.get("/test", (req, res) => {
  res.json({
    message: "ERP API is running",
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
