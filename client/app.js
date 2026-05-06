const state = {
  apiBase: localStorage.getItem("apiBase") || "http://localhost:4000",
  token: localStorage.getItem("token") || "",
  user: null,
  view: "login"
};

const viewConfig = {
  login: {
    title: "Login",
    subtitle: "Secure access to the ERP suite."
  },
  dashboard: {
    title: "Dashboard",
    subtitle: "Analytics snapshot for ERP performance."
  },
  students: {
    title: "Student Management",
    subtitle: "Create, update, and manage student records."
  },
  attendance: {
    title: "Attendance",
    subtitle: "Mark and review attendance records."
  },
  fees: {
    title: "Fees",
    subtitle: "Track fee collection and payments."
  },
  results: {
    title: "Results",
    subtitle: "Capture marks and review academic performance."
  }
};

const ui = {
  status: document.getElementById("status"),
  navLinks: document.querySelectorAll(".nav-link"),
  views: document.querySelectorAll(".view"),
  viewTitle: document.getElementById("view-title"),
  viewSubtitle: document.getElementById("view-subtitle"),
  apiBase: document.getElementById("api-base"),
  saveApi: document.getElementById("save-api"),
  logout: document.getElementById("logout"),
  userName: document.getElementById("user-name"),
  userEmail: document.getElementById("user-email"),
  userRole: document.getElementById("user-role"),
  statStudents: document.getElementById("stat-students"),
  statAttendance: document.getElementById("stat-attendance"),
  statFees: document.getElementById("stat-fees"),
  statResults: document.getElementById("stat-results"),
  chartAttendance: document.getElementById("chart-attendance"),
  chartFees: document.getElementById("chart-fees"),
  chartResults: document.getElementById("chart-results"),
  chartGrades: document.getElementById("chart-grades"),
  studentsTable: document.getElementById("students-table"),
  attendanceTable: document.getElementById("attendance-table"),
  attendancePagination: document.getElementById("attendance-pagination"),
  feesTable: document.getElementById("fees-table"),
  resultsTable: document.getElementById("results-table"),
  resultSummary: document.getElementById("result-summary")
};

const setStatus = (message, type = "info") => {
  if (!message) {
    ui.status.classList.add("hidden");
    ui.status.textContent = "";
    ui.status.classList.remove("error");
    return;
  }

  ui.status.textContent = message;
  ui.status.classList.toggle("error", type === "error");
  ui.status.classList.remove("hidden");
};

const setView = (view) => {
  state.view = view;
  const config = viewConfig[view] || viewConfig.login;
  ui.viewTitle.textContent = config.title;
  ui.viewSubtitle.textContent = config.subtitle;

  ui.views.forEach((section) => {
    section.classList.toggle("active", section.dataset.view === view);
  });

  ui.navLinks.forEach((link) => {
    link.classList.toggle("is-active", link.dataset.view === view);
  });
};

const setUserInfo = (user) => {
  if (!user) {
    ui.userName.textContent = "Guest";
    ui.userEmail.textContent = "Not signed in";
    ui.userRole.textContent = "Public";
    return;
  }

  ui.userName.textContent = user.name || "User";
  ui.userEmail.textContent = user.email || "";
  ui.userRole.textContent = user.role || "Unknown";
};

const setToken = (token) => {
  state.token = token || "";
  if (state.token) {
    localStorage.setItem("token", state.token);
  } else {
    localStorage.removeItem("token");
  }
};

const saveApiBase = () => {
  const value = ui.apiBase.value.trim();
  if (!value) {
    setStatus("API base URL cannot be empty", "error");
    return;
  }
  state.apiBase = value;
  localStorage.setItem("apiBase", value);
  setStatus("API base URL saved");
};

const apiFetch = async (path, { method = "GET", body, auth = true } = {}) => {
  if (auth && !state.token) {
    throw new Error("Please sign in first");
  }

  const headers = { "Content-Type": "application/json" };
  if (auth && state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(`${state.apiBase}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
};

const parseForm = (form) => Object.fromEntries(new FormData(form).entries());

const renderTable = (tbody, rows, columns) => {
  tbody.innerHTML = "";
  if (!rows || rows.length === 0) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = columns.length;
    emptyCell.textContent = "No records found";
    emptyRow.appendChild(emptyCell);
    tbody.appendChild(emptyRow);
    return;
  }

  rows.forEach((row) => {
    const tr = document.createElement("tr");
    columns.forEach((column) => {
      const td = document.createElement("td");
      td.textContent = column.format ? column.format(row) : row[column.key] ?? "-";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
};

const renderBars = (container, items, { labelKey, valueKey, maxValue, valueFormat }) => {
  container.innerHTML = "";
  if (!items || items.length === 0) {
    container.innerHTML = "<p class=\"muted\">No chart data</p>";
    return;
  }

  const max = maxValue || Math.max(...items.map((item) => item[valueKey] || 0), 1);
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "chart-row";

    const label = document.createElement("span");
    label.textContent = item[labelKey];

    const bar = document.createElement("div");
    bar.className = "chart-bar";
    const barFill = document.createElement("span");
    barFill.style.width = `${Math.min((item[valueKey] / max) * 100, 100)}%`;
    bar.appendChild(barFill);

    const value = document.createElement("span");
    value.textContent = valueFormat ? valueFormat(item[valueKey]) : item[valueKey];

    row.appendChild(label);
    row.appendChild(bar);
    row.appendChild(value);
    container.appendChild(row);
  });
};

const loadSession = async () => {
  if (!state.token) {
    setUserInfo(null);
    setView("login");
    return;
  }

  try {
    const data = await apiFetch("/api/auth/me");
    state.user = data.data.user;
    setUserInfo(state.user);
    setView("dashboard");
    await loadDashboard();
  } catch (error) {
    setToken("");
    setUserInfo(null);
    setView("login");
    setStatus(error.message, "error");
  }
};

const login = async (form) => {
  try {
    const payload = parseForm(form);
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      body: payload,
      auth: false
    });

    setToken(data.data.token);
    state.user = data.data.user;
    setUserInfo(state.user);
    setStatus("Login successful");
    setView("dashboard");
    await loadDashboard();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const logout = () => {
  setToken("");
  state.user = null;
  setUserInfo(null);
  setView("login");
  setStatus("Logged out");
};

const loadDashboard = async (filters = {}) => {
  try {
    const params = new URLSearchParams(filters);
    const data = await apiFetch(`/api/dashboard/overview?${params.toString()}`);
    const totals = data.data.totals;
    const charts = data.data.charts;

    ui.statStudents.textContent = totals.students;
    ui.statAttendance.textContent = `${totals.attendanceAverage}%`;
    ui.statFees.textContent = totals.feesCollected;
    ui.statResults.textContent = totals.resultAverage;

    renderBars(ui.chartAttendance, charts.attendanceByDate, {
      labelKey: "date",
      valueKey: "percentage",
      maxValue: 100,
      valueFormat: (value) => `${value}%`
    });

    renderBars(ui.chartFees, charts.feesByMonth, {
      labelKey: "period",
      valueKey: "amount",
      valueFormat: (value) => value.toFixed(0)
    });

    renderBars(ui.chartResults, charts.resultsBySubject, {
      labelKey: "subject",
      valueKey: "averageMarks",
      maxValue: 100,
      valueFormat: (value) => value.toFixed(1)
    });

    renderBars(ui.chartGrades, charts.gradeDistribution, {
      labelKey: "grade",
      valueKey: "count"
    });
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const loadStudents = async () => {
  try {
    const data = await apiFetch("/api/students");
    const students = data.data.students || [];
    renderTable(ui.studentsTable, students, [
      { key: "name" },
      { key: "email" },
      { key: "course" },
      { key: "year" },
      { key: "rollNumber" },
      { key: "userId", format: (row) => row.userId || "-" }
    ]);
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const addStudent = async (form) => {
  try {
    const payload = parseForm(form);
    payload.year = Number(payload.year);
    if (!payload.userId) {
      delete payload.userId;
    }
    await apiFetch("/api/students", { method: "POST", body: payload });
    setStatus("Student added");
    form.reset();
    await loadStudents();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const updateStudent = async (form) => {
  try {
    const payload = parseForm(form);
    const id = payload.id;
    delete payload.id;

    if (payload.year) {
      payload.year = Number(payload.year);
    } else {
      delete payload.year;
    }

    if (payload.unlinkUser === "true") {
      payload.userId = null;
    } else if (!payload.userId) {
      delete payload.userId;
    }

    delete payload.unlinkUser;

    await apiFetch(`/api/students/${id}`, { method: "PUT", body: payload });
    setStatus("Student updated");
    form.reset();
    await loadStudents();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const deleteStudent = async (form) => {
  try {
    const payload = parseForm(form);
    await apiFetch(`/api/students/${payload.id}`, { method: "DELETE" });
    setStatus("Student removed");
    form.reset();
    await loadStudents();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const markAttendance = async (form) => {
  try {
    const payload = parseForm(form);
    await apiFetch("/api/attendance", { method: "POST", body: payload });
    setStatus("Attendance marked");
    form.reset();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const bulkAttendance = async (form) => {
  try {
    const payload = parseForm(form);
    const records = JSON.parse(payload.records);
    await apiFetch("/api/attendance/bulk", {
      method: "POST",
      body: {
        subject: payload.subject,
        date: payload.date,
        records
      }
    });
    setStatus("Bulk attendance submitted");
    form.reset();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const loadAttendance = async (form) => {
  try {
    const payload = parseForm(form);
    const studentId = payload.studentId;
    delete payload.studentId;

    const params = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      if (value) {
        params.append(key, value);
      }
    });

    const data = await apiFetch(`/api/attendance/student/${studentId}?${params.toString()}`);
    const attendance = data.data.attendance || [];

    renderTable(ui.attendanceTable, attendance, [
      { key: "date" },
      { key: "subject" },
      { key: "status" }
    ]);

    const pagination = data.data.pagination;
    if (pagination) {
      ui.attendancePagination.textContent =
        `Page ${pagination.page} of ${pagination.pages} | Total ${pagination.total}`;
    } else {
      ui.attendancePagination.textContent = "";
    }
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const addFee = async (form) => {
  try {
    const payload = parseForm(form);
    payload.amount = Number(payload.amount);
    if (!payload.paymentDate) {
      delete payload.paymentDate;
    }
    await apiFetch("/api/fees", { method: "POST", body: payload });
    setStatus("Fee record created");
    form.reset();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const updateFeeStatus = async (form) => {
  try {
    const payload = parseForm(form);
    const feeId = payload.feeId;
    delete payload.feeId;
    if (!payload.paymentDate) {
      delete payload.paymentDate;
    }
    await apiFetch(`/api/fees/${feeId}/status`, { method: "PATCH", body: payload });
    setStatus("Fee status updated");
    form.reset();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const loadFees = async (form) => {
  try {
    const payload = parseForm(form);
    const studentId = payload.studentId;
    const data = await apiFetch(`/api/fees/student/${studentId}`);
    const fees = data.data.fees || [];

    renderTable(ui.feesTable, fees, [
      { key: "amount" },
      { key: "status" },
      { key: "paymentDate", format: (row) => row.paymentDate || "-" },
      { key: "createdAt", format: (row) => row.createdAt || "-" }
    ]);
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const addResult = async (form) => {
  try {
    const payload = parseForm(form);
    payload.marks = Number(payload.marks);
    await apiFetch("/api/results", { method: "POST", body: payload });
    setStatus("Marks added");
    form.reset();
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const loadResults = async (form) => {
  try {
    const payload = parseForm(form);
    const studentId = payload.studentId;
    delete payload.studentId;

    const params = new URLSearchParams();
    if (payload.subject) {
      params.append("subject", payload.subject);
    }

    const data = await apiFetch(`/api/results/student/${studentId}?${params.toString()}`);
    const results = data.data.results || [];
    const summary = data.data.summary || {};

    renderTable(ui.resultsTable, results, [
      { key: "subject" },
      { key: "marks" },
      { key: "grade" }
    ]);

    ui.resultSummary.textContent =
      `Total: ${summary.totalMarks || 0}/${summary.maxMarks || 0} | ` +
      `Percentage: ${summary.percentage || 0}% | Grade: ${summary.grade || "-"}`;
  } catch (error) {
    setStatus(error.message, "error");
  }
};

const wireEvents = () => {
  ui.apiBase.value = state.apiBase;

  ui.saveApi.addEventListener("click", saveApiBase);
  ui.logout.addEventListener("click", logout);

  ui.navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      setView(link.dataset.view);
      if (link.dataset.view === "dashboard") {
        loadDashboard();
      }
    });
  });

  document.getElementById("login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    login(event.target);
  });

  document.getElementById("dashboard-filter-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const payload = parseForm(event.target);
    const filters = {};
    if (payload.from) filters.from = payload.from;
    if (payload.to) filters.to = payload.to;
    loadDashboard(filters);
  });

  document.getElementById("student-add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addStudent(event.target);
  });

  document.getElementById("student-update-form").addEventListener("submit", (event) => {
    event.preventDefault();
    updateStudent(event.target);
  });

  document.getElementById("student-delete-form").addEventListener("submit", (event) => {
    event.preventDefault();
    deleteStudent(event.target);
  });

  document.getElementById("refresh-students").addEventListener("click", loadStudents);

  document.getElementById("attendance-form").addEventListener("submit", (event) => {
    event.preventDefault();
    markAttendance(event.target);
  });

  document.getElementById("attendance-bulk-form").addEventListener("submit", (event) => {
    event.preventDefault();
    bulkAttendance(event.target);
  });

  document.getElementById("attendance-view-form").addEventListener("submit", (event) => {
    event.preventDefault();
    loadAttendance(event.target);
  });

  document.getElementById("refresh-attendance").addEventListener("click", () => {
    const form = document.getElementById("attendance-view-form");
    if (form.studentId.value) {
      loadAttendance(form);
    }
  });

  document.getElementById("fee-add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addFee(event.target);
  });

  document.getElementById("fee-status-form").addEventListener("submit", (event) => {
    event.preventDefault();
    updateFeeStatus(event.target);
  });

  document.getElementById("fee-history-form").addEventListener("submit", (event) => {
    event.preventDefault();
    loadFees(event.target);
  });

  document.getElementById("refresh-fees").addEventListener("click", () => {
    const form = document.getElementById("fee-history-form");
    if (form.studentId.value) {
      loadFees(form);
    }
  });

  document.getElementById("result-add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addResult(event.target);
  });

  document.getElementById("result-view-form").addEventListener("submit", (event) => {
    event.preventDefault();
    loadResults(event.target);
  });

  document.getElementById("refresh-results").addEventListener("click", () => {
    const form = document.getElementById("result-view-form");
    if (form.studentId.value) {
      loadResults(form);
    }
  });
};

wireEvents();
loadSession();
