const express = require("express");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const { createToken } = require("../utils/auth");
const { authMiddleware } = require("../middleware/auth");
const { ROLES } = require("../constants/roles");

const router = express.Router();

const normalizeEmail = (email) => email.trim().toLowerCase();

const buildAuthResponse = (user) => {
  const safeUser = user.toSafeObject
    ? user.toSafeObject()
    : {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role
      };

  return {
    user: safeUser,
    token: createToken(user)
  };
};

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required"
      });
    }

    if (role && !ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${ROLES.join(", ")}`
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters"
      });
    }

    const normalizedEmail = normalizeEmail(email);
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: role || "Student"
    });

    return res.status(201).json({
      success: true,
      message: "User registered",
      data: buildAuthResponse(user)
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    console.error("Register error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to register user"
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+passwordHash"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    return res.json({
      success: true,
      message: "Login successful",
      data: buildAuthResponse(user)
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to login"
    });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.json({
      success: true,
      data: { user: user.toSafeObject() }
    });
  } catch (error) {
    console.error("Me error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile"
    });
  }
});

module.exports = router;
