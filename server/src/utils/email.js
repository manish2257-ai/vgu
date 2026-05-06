const nodemailer = require("nodemailer");

const getEmailConfig = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_SECURE } =
    process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) {
    return null;
  }

  const port = Number(SMTP_PORT);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error("SMTP_PORT must be a valid number");
  }

  return {
    host: SMTP_HOST,
    port,
    secure: String(SMTP_SECURE || "false").toLowerCase() === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS
    },
    from: SMTP_FROM
  };
};

const sendEmail = async ({ to, subject, text }) => {
  const config = getEmailConfig();

  if (!config) {
    return { sent: false, reason: "Email not configured" };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth
  });

  const info = await transporter.sendMail({
    from: config.from,
    to,
    subject,
    text
  });

  return { sent: true, messageId: info.messageId };
};

module.exports = { sendEmail };
