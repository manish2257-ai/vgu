const Attendance = require("../models/Attendance");
const ExamResult = require("../models/ExamResult");
const Fee = require("../models/Fee");
const Student = require("../models/Student");

const normalizeDate = (value) => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
};

const buildDateRange = (from, to) => {
  const range = {};

  if (from) {
    const normalizedFrom = normalizeDate(from);
    if (!normalizedFrom) {
      return { error: "from must be a valid date" };
    }
    range.$gte = normalizedFrom;
  }

  if (to) {
    const normalizedTo = normalizeDate(to);
    if (!normalizedTo) {
      return { error: "to must be a valid date" };
    }
    const nextDay = new Date(normalizedTo);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    range.$lt = nextDay;
  }

  if (Object.keys(range).length === 0) {
    return { range: null };
  }

  return { range };
};

const calculatePercentage = (numerator, denominator) => {
  if (!denominator) {
    return 0;
  }

  return Math.round((numerator / denominator) * 10000) / 100;
};

const gradeFromMarks = (marks) => {
  if (marks >= 90) return "A+";
  if (marks >= 80) return "A";
  if (marks >= 70) return "B";
  if (marks >= 60) return "C";
  if (marks >= 50) return "D";
  return "F";
};

const getDashboardOverview = async (req, res) => {
  const { from, to } = req.query || {};
  const { range, error } = buildDateRange(from, to);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error
    });
  }

  const attendanceMatch = range ? { date: range } : {};
  const feeMatch = {
    status: "paid",
    ...(range ? { paymentDate: range } : {})
  };
  const resultMatch = range ? { createdAt: range } : {};

  try {
    const [
      totalStudents,
      attendanceSummary,
      attendanceChart,
      feeSummary,
      feeChart,
      resultSummary,
      resultBySubject,
      gradeDistribution
    ] = await Promise.all([
      Student.countDocuments(),
      Attendance.aggregate([
        { $match: attendanceMatch },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            present: {
              $sum: {
                $cond: [{ $eq: ["$status", "present"] }, 1, 0]
              }
            }
          }
        }
      ]),
      Attendance.aggregate([
        { $match: attendanceMatch },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$date"
              }
            },
            total: { $sum: 1 },
            present: {
              $sum: {
                $cond: [{ $eq: ["$status", "present"] }, 1, 0]
              }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Fee.aggregate([
        { $match: feeMatch },
        {
          $group: {
            _id: null,
            totalPaid: { $sum: "$amount" },
            paidCount: { $sum: 1 }
          }
        }
      ]),
      Fee.aggregate([
        { $match: feeMatch },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m",
                date: {
                  $ifNull: ["$paymentDate", "$createdAt"]
                }
              }
            },
            amount: { $sum: "$amount" },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      ExamResult.aggregate([
        { $match: resultMatch },
        {
          $group: {
            _id: null,
            avgMarks: { $avg: "$marks" },
            total: { $sum: 1 }
          }
        }
      ]),
      ExamResult.aggregate([
        { $match: resultMatch },
        {
          $group: {
            _id: "$subject",
            avgMarks: { $avg: "$marks" },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      ExamResult.aggregate([
        { $match: resultMatch },
        {
          $project: {
            grade: {
              $switch: {
                branches: [
                  { case: { $gte: ["$marks", 90] }, then: "A+" },
                  { case: { $gte: ["$marks", 80] }, then: "A" },
                  { case: { $gte: ["$marks", 70] }, then: "B" },
                  { case: { $gte: ["$marks", 60] }, then: "C" },
                  { case: { $gte: ["$marks", 50] }, then: "D" }
                ],
                default: "F"
              }
            }
          }
        },
        {
          $group: {
            _id: "$grade",
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const attendanceData = attendanceSummary[0] || { total: 0, present: 0 };
    const attendanceAverage = calculatePercentage(
      attendanceData.present,
      attendanceData.total
    );

    const attendanceSeries = attendanceChart.map((entry) => ({
      date: entry._id,
      present: entry.present,
      total: entry.total,
      percentage: calculatePercentage(entry.present, entry.total)
    }));

    const feeData = feeSummary[0] || { totalPaid: 0, paidCount: 0 };
    const feeSeries = feeChart.map((entry) => ({
      period: entry._id,
      amount: entry.amount,
      count: entry.count
    }));

    const resultData = resultSummary[0] || { avgMarks: 0, total: 0 };
    const averageMarks = resultData.avgMarks ? Math.round(resultData.avgMarks * 100) / 100 : 0;
    const resultSeries = resultBySubject.map((entry) => ({
      subject: entry._id,
      averageMarks: Math.round(entry.avgMarks * 100) / 100,
      count: entry.count
    }));

    const gradeSeries = gradeDistribution.map((entry) => ({
      grade: entry._id,
      count: entry.count
    }));

    return res.json({
      success: true,
      data: {
        totals: {
          students: totalStudents,
          attendanceAverage,
          feesCollected: Math.round(feeData.totalPaid * 100) / 100,
          resultAverage: averageMarks
        },
        charts: {
          attendanceByDate: attendanceSeries,
          feesByMonth: feeSeries,
          resultsBySubject: resultSeries,
          gradeDistribution: gradeSeries
        }
      }
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard analytics"
    });
  }
};

module.exports = { getDashboardOverview };
