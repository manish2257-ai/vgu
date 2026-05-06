const jwt = require("jsonwebtoken");

const requireJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
};

const createToken = (user) => {
  const secret = requireJwtSecret();
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email
    },
    secret,
    { expiresIn: "7d" }
  );
};

const verifyToken = (token) => {
  const secret = requireJwtSecret();
  return jwt.verify(token, secret);
};

module.exports = { createToken, verifyToken };
