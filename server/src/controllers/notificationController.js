const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");
const { sendEmail } = require("../utils/email");

const normalizeBoolean = (value) => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value).toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return undefined;
};

const ensureValidId = (id, res, label) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: `Invalid ${label} id`
    });
    return false;
  }

  return true;
};

const formatNotification = (notification) => ({
  id: notification._id.toString(),
  recipientId: notification.recipient.toString(),
  role: notification.role,
  title: notification.title,
  message: notification.message,
  read: notification.read,
  readAt: notification.readAt,
  createdAt: notification.createdAt,
  channel: notification.channel
});

const createNotification = async (req, res) => {
  try {
    const { title, message, userId, role, sendEmail: sendEmailFlag } = req.body || {};

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "title and message are required"
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "title must be a non-empty string"
      });
    }

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "message must be a non-empty string"
      });
    }

    const hasUserId = Boolean(userId);
    const hasRole = Boolean(role);

    if (hasUserId === hasRole) {
      return res.status(400).json({
        success: false,
        message: "Provide either userId or role"
      });
    }

    const shouldSendEmail = Boolean(sendEmailFlag);

    if (hasUserId) {
      if (!ensureValidId(userId, res, "user")) {
        return undefined;
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }

      const notification = await Notification.create({
        recipient: user._id,
        role: user.role,
        title: title.trim(),
        message: message.trim(),
        channel: { email: shouldSendEmail }
      });

      let emailResult = { sent: false, reason: "Email not requested" };
      if (shouldSendEmail) {
        try {
          emailResult = await sendEmail({
            to: user.email,
            subject: title.trim(),
            text: message.trim()
          });
        } catch (error) {
          emailResult = { sent: false, reason: error.message };
        }
      }

      return res.status(201).json({
        success: true,
        message: "Notification sent",
        data: {
          notification: formatNotification(notification),
          email: emailResult
        }
      });
    }

    if (!ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `role must be one of: ${ROLES.join(", ")}`
      });
    }

    const users = await User.find({ role }).select("_id");
    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No users found for the selected role"
      });
    }

    const notifications = users.map((user) => ({
      recipient: user._id,
      role,
      title: title.trim(),
      message: message.trim(),
      channel: { email: false }
    }));

    await Notification.insertMany(notifications, { ordered: false });

    return res.status(201).json({
      success: true,
      message: "Notifications sent",
      data: {
        total: notifications.length,
        email: {
          sent: false,
          reason: "Email sending for role broadcasts is not enabled"
        }
      }
    });
  } catch (error) {
    console.error("Create notification error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send notification"
    });
  }
};

const listNotifications = async (req, res) => {
  const { page, limit, sort, role, userId, read } = req.query || {};
  const normalizedRead = normalizeBoolean(read);

  const pageNumber = page === undefined ? 1 : Number(page);
  const limitNumber = limit === undefined ? 20 : Number(limit);

  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return res.status(400).json({
      success: false,
      message: "page must be a positive integer"
    });
  }

  if (!Number.isInteger(limitNumber) || limitNumber < 1 || limitNumber > 100) {
    return res.status(400).json({
      success: false,
      message: "limit must be an integer between 1 and 100"
    });
  }

  const sortDirection = sort ? String(sort).toLowerCase() : "desc";
  if (!Object.prototype.hasOwnProperty.call({ asc: true, desc: true }, sortDirection)) {
    return res.status(400).json({
      success: false,
      message: "sort must be asc or desc"
    });
  }

  if (role && !ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: `role must be one of: ${ROLES.join(", ")}`
    });
  }

  if (userId && !ensureValidId(userId, res, "user")) {
    return undefined;
  }

  const query = {};
  if (role) {
    query.role = role;
  }

  if (userId) {
    query.recipient = userId;
  }

  if (normalizedRead !== undefined) {
    query.read = normalizedRead;
  }

  const sortOrder = sortDirection === "asc" ? 1 : -1;
  const skip = (pageNumber - 1) * limitNumber;

  try {
    const [total, notifications] = await Promise.all([
      Notification.countDocuments(query),
      Notification.find(query)
        .sort({ createdAt: sortOrder })
        .skip(skip)
        .limit(limitNumber)
        .lean()
    ]);

    return res.json({
      success: true,
      data: {
        notifications: notifications.map(formatNotification),
        pagination: {
          page: pageNumber,
          limit: limitNumber,
          total,
          pages: total === 0 ? 0 : Math.ceil(total / limitNumber),
          sort: sortDirection
        }
      }
    });
  } catch (error) {
    console.error("List notifications error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch notifications"
    });
  }
};

const listMyNotifications = async (req, res) => {
  const { page, limit, sort, read } = req.query || {};
  const normalizedRead = normalizeBoolean(read);

  const pageNumber = page === undefined ? 1 : Number(page);
  const limitNumber = limit === undefined ? 20 : Number(limit);

  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return res.status(400).json({
      success: false,
      message: "page must be a positive integer"
    });
  }

  if (!Number.isInteger(limitNumber) || limitNumber < 1 || limitNumber > 100) {
    return res.status(400).json({
      success: false,
      message: "limit must be an integer between 1 and 100"
    });
  }

  const sortDirection = sort ? String(sort).toLowerCase() : "desc";
  if (!Object.prototype.hasOwnProperty.call({ asc: true, desc: true }, sortDirection)) {
    return res.status(400).json({
      success: false,
      message: "sort must be asc or desc"
    });
  }

  const query = { recipient: req.user.id };
  if (normalizedRead !== undefined) {
    query.read = normalizedRead;
  }

  const sortOrder = sortDirection === "asc" ? 1 : -1;
  const skip = (pageNumber - 1) * limitNumber;

  try {
    const [total, notifications] = await Promise.all([
      Notification.countDocuments(query),
      Notification.find(query)
        .sort({ createdAt: sortOrder })
        .skip(skip)
        .limit(limitNumber)
        .lean()
    ]);

    return res.json({
      success: true,
      data: {
        notifications: notifications.map(formatNotification),
        pagination: {
          page: pageNumber,
          limit: limitNumber,
          total,
          pages: total === 0 ? 0 : Math.ceil(total / limitNumber),
          sort: sortDirection
        }
      }
    });
  } catch (error) {
    console.error("List my notifications error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch notifications"
    });
  }
};

const updateReadStatus = async (req, res) => {
  const { id } = req.params;

  if (!ensureValidId(id, res, "notification")) {
    return undefined;
  }

  const { read } = req.body || {};
  const normalizedRead = normalizeBoolean(read);

  if (normalizedRead === undefined) {
    return res.status(400).json({
      success: false,
      message: "read must be true or false"
    });
  }

  try {
    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found"
      });
    }

    const isAdmin = req.user.role === "Admin";
    if (!isAdmin && notification.recipient.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own notifications"
      });
    }

    notification.read = normalizedRead;
    notification.readAt = normalizedRead ? new Date() : null;

    await notification.save();

    return res.json({
      success: true,
      message: "Notification updated",
      data: { notification: formatNotification(notification) }
    });
  } catch (error) {
    console.error("Update notification error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update notification"
    });
  }
};

module.exports = {
  createNotification,
  listNotifications,
  listMyNotifications,
  updateReadStatus
};
