import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";
import { ensureNotificationPermission, sendNotification } from "../utils/notify";

function isDueSoon(dueDateStr) {
  if (!dueDateStr) return false;
  const now = new Date();
  const due = new Date(dueDateStr);
  const diffMs = due - now;
  const hours = diffMs / (1000 * 60 * 60);
  return hours >= 0 && hours <= 24;
}

function isOverdue(dueDateStr) {
  if (!dueDateStr) return false;
  const now = new Date();
  const due = new Date(dueDateStr);
  return due < now;
}

function Dashboard() {
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [myId, setMyId] = useState("");

  // create form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  // UI states
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  // filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("dueAsc"); // dueAsc | dueDesc | newest

  // edit
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    dueDate: "",
    assignedTo: "",
  });

  // reminders
  const [remindersEnabled, setRemindersEnabled] = useState(
    localStorage.getItem("remindersEnabled") === "true"
  );

  const cacheKey = (uid) => (uid ? `tasks_cache_${uid}` : "tasks_cache");

  const fetchAll = async () => {
    try {
      const meRes = await api.get("/auth/me");
      const uid = meRes.data.user._id;
      setMyId(uid);

      // show cached tasks instantly
      const cached = localStorage.getItem(cacheKey(uid));
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) setTasks(parsed);
        } catch {}
      }

      const [tasksRes, usersRes] = await Promise.all([
        api.get("/tasks/my"),
        api.get("/users"),
      ]);

      setTasks(tasksRes.data.tasks);
      setUsers(usersRes.data.users);

      if (!assignedTo && usersRes.data.users.length > 0) {
        setAssignedTo(usersRes.data.users[0]._id);
      }

      localStorage.setItem(cacheKey(uid), JSON.stringify(tasksRes.data.tasks));
    } catch (err) {
      console.error(err);
      setMsg("Failed to load data. Please login again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line
  }, []);

  const dueSoonCount = useMemo(() => {
    return tasks.filter((t) => t.status !== "completed" && isDueSoon(t.dueDate))
      .length;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    let list = [...tasks];

    if (statusFilter !== "all") {
      list = list.filter((t) => t.status === statusFilter);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          (t.title || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q)
      );
    }

    if (sortBy === "dueAsc") {
      list.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    } else if (sortBy === "dueDesc") {
      list.sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate));
    } else if (sortBy === "newest") {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  }, [tasks, statusFilter, search, sortBy]);

  const refreshMyTasks = async () => {
    const tasksRes = await api.get("/tasks/my");
    setTasks(tasksRes.data.tasks);
    if (myId) localStorage.setItem(cacheKey(myId), JSON.stringify(tasksRes.data.tasks));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg("");

    if (!title || !dueDate || !assignedTo) {
      setMsg("Title, due date and assignee are required.");
      return;
    }

    setCreating(true);
    try {
      await api.post("/tasks", { title, description, dueDate, assignedTo });

      setMsg("Task created ✅");
      setTitle("");
      setDescription("");
      setDueDate("");

      await refreshMyTasks();
    } catch (err) {
      setMsg(err?.response?.data?.message || "Failed to create task.");
    } finally {
      setCreating(false);
    }
  };

  const updateStatus = async (taskId, newStatus) => {
    try {
      await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      await refreshMyTasks();
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update status");
    }
  };

  const deleteTask = async (taskId) => {
    const ok = window.confirm("Delete this task?");
    if (!ok) return;

    try {
      await api.delete(`/tasks/${taskId}`);
      await refreshMyTasks();
      setMsg("Task deleted ✅");
    } catch (err) {
      console.log("Delete error:", err?.response?.data || err.message);
      setMsg(err?.response?.data?.message || "Failed to delete task.");
    }
  };

  const startEdit = (task) => {
    setEditingId(task._id);
    setEditForm({
      title: task.title || "",
      description: task.description || "",
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      assignedTo: task.assignedTo?._id || task.assignedTo || "",
    });
  };

  const cancelEdit = () => {
    setEditingId("");
    setEditForm({ title: "", description: "", dueDate: "", assignedTo: "" });
  };

  // ✅ FIXED: ONLY PUT (PATCH route backend me nahi hai)
  const saveEdit = async (taskId) => {
    try {
      const payload = {
        title: editForm.title?.trim(),
        description: editForm.description?.trim(),
        dueDate: editForm.dueDate, // ✅ keep YYYY-MM-DD
        assignedTo: editForm.assignedTo,
      };

      await api.put(`/tasks/${taskId}`, payload);

      cancelEdit();
      await refreshMyTasks();
      setMsg("Task updated ✅");
    } catch (err) {
      console.log("Update error:", err?.response?.data || err.message);
      setMsg(err?.response?.data?.message || "Failed to update task.");
    }
  };

  const enableReminders = async () => {
    const ok = await ensureNotificationPermission();
    if (!ok) {
      alert("Notification permission denied. Please allow notifications in browser settings.");
      return;
    }
    localStorage.setItem("remindersEnabled", "true");
    setRemindersEnabled(true);
    alert("Reminders enabled ✅");
  };

  // Notifications: due soon (once per task per day)
  useEffect(() => {
    if (!remindersEnabled) return;

    const tick = () => {
      const now = Date.now();
      const sent = JSON.parse(localStorage.getItem("reminderSent") || "{}");

      tasks.forEach((t) => {
        if (t.status === "completed") return;
        if (!t.dueDate) return;

        const due = new Date(t.dueDate).getTime();
        const diffHrs = (due - now) / (1000 * 60 * 60);

        if (diffHrs >= 0 && diffHrs <= 24) {
          const key = `${t._id}_${new Date().toISOString().slice(0, 10)}`;
          if (sent[key]) return;

          sendNotification("⏰ Task Due Soon", `${t.title} is due within 24 hours.`);
          sent[key] = true;
        }
      });

      localStorage.setItem("reminderSent", JSON.stringify(sent));
    };

    tick();
    const id = setInterval(tick, 120000);
    return () => clearInterval(id);
  }, [tasks, remindersEnabled]);

  if (loading) return <p className="container">Loading...</p>;

  return (
    <>
      <Navbar />

      <div className="container">
        <div className="row" style={{ alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ marginBottom: 6 }}>My Tasks</h2>
            <Link to="/history">View Task History</Link>

            <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {!remindersEnabled ? (
                <button className="primary" onClick={enableReminders}>
                  🔔 Enable Reminders
                </button>
              ) : (
                <span className="badge ok">🔔 Reminders ON</span>
              )}
            </div>
          </div>
        </div>

        {dueSoonCount > 0 && (
          <div className="alert" style={{ marginTop: 14 }}>
            ⏰ You have <b>{dueSoonCount}</b> task(s) due in the next 24 hours.
          </div>
        )}

        <div className="card" style={{ marginTop: 14 }}>
          <h3 style={{ marginTop: 0 }}>Create Task</h3>

          <form onSubmit={handleCreate}>
            <div className="row">
              <div className="col">
                <label>Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                />
              </div>

              <div className="col">
                <label>Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Task details"
                rows={3}
              />
            </div>

            <div className="row" style={{ marginTop: 12 }}>
              <div className="col">
                <label>Assign To</label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="col" style={{ display: "flex", alignItems: "flex-end" }}>
                <button className="primary" type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create Task"}
                </button>
              </div>
            </div>
          </form>

          {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
        </div>

        <div className="card" style={{ marginTop: 14 }}>
          <div className="toolbar">
            <div style={{ minWidth: 180 }}>
              <label>Status Filter</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">all</option>
                <option value="pending">pending</option>
                <option value="in_progress">in_progress</option>
                <option value="completed">completed</option>
              </select>
            </div>

            <div style={{ minWidth: 220, flex: 1 }}>
              <label>Search</label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title/description..."
              />
            </div>

            <div style={{ minWidth: 180 }}>
              <label>Sort</label>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="dueAsc">Due date ↑</option>
                <option value="dueDesc">Due date ↓</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            {filteredTasks.length === 0 ? (
              <p>No tasks found.</p>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {filteredTasks.map((task) => {
                  const overdue = task.status !== "completed" && isOverdue(task.dueDate);
                  const soon = task.status !== "completed" && isDueSoon(task.dueDate);

                  return (
                    <div key={task._id} className="taskItem">
                      <div style={{ flex: 1 }}>
                        {editingId === task._id ? (
                          <>
                            <div className="row">
                              <div className="col">
                                <label>Title</label>
                                <input
                                  value={editForm.title}
                                  onChange={(e) =>
                                    setEditForm((p) => ({ ...p, title: e.target.value }))
                                  }
                                />
                              </div>

                              <div className="col">
                                <label>Due Date</label>
                                <input
                                  type="date"
                                  value={editForm.dueDate}
                                  onChange={(e) =>
                                    setEditForm((p) => ({ ...p, dueDate: e.target.value }))
                                  }
                                />
                              </div>
                            </div>

                            <div style={{ marginTop: 10 }}>
                              <label>Description</label>
                              <textarea
                                rows={3}
                                value={editForm.description}
                                onChange={(e) =>
                                  setEditForm((p) => ({
                                    ...p,
                                    description: e.target.value,
                                  }))
                                }
                              />
                            </div>

                            <div style={{ marginTop: 10 }}>
                              <label>Assign To</label>
                              <select
                                value={editForm.assignedTo}
                                onChange={(e) =>
                                  setEditForm((p) => ({
                                    ...p,
                                    assignedTo: e.target.value,
                                  }))
                                }
                              >
                                {users.map((u) => (
                                  <option key={u._id} value={u._id}>
                                    {u.name} ({u.email})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
                              <button className="primary" onClick={() => saveEdit(task._id)}>
                                Save
                              </button>
                              <button onClick={cancelEdit}>Cancel</button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="taskTitle">
                              {task.title}
                              {task.status === "completed" && (
                                <span className="badge ok">completed</span>
                              )}
                              {overdue && <span className="badge danger">overdue</span>}
                              {soon && <span className="badge warn">due soon</span>}
                            </div>

                            <div className="taskMeta">
                              Due: <b>{task.dueDate ? task.dueDate.slice(0, 10) : "—"}</b>{" "}
                              • Assigned: <b>{task.assignedTo?.name || "—"}</b>
                            </div>

                            {task.description && (
                              <div style={{ marginTop: 6, color: "#374151" }}>
                                {task.description}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {editingId !== task._id && (
                        <div style={{ minWidth: 240 }}>
                          <label>Status</label>
                          <select
                            value={task.status}
                            onChange={(e) => updateStatus(task._id, e.target.value)}
                          >
                            <option value="pending">pending</option>
                            <option value="in_progress">in_progress</option>
                            <option value="completed">completed</option>
                          </select>

                          <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
                            <button onClick={() => startEdit(task)}>Edit</button>
                            <button className="danger" onClick={() => deleteTask(task._id)}>
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default Dashboard;
