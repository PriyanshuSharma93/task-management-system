import { useEffect, useState } from "react";
import api from "../services/api";
import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";

function History() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  const fetchHistory = async () => {
    try {
      const res = await api.get("/tasks/my?status=completed");
      setTasks(res.data.tasks);
    } catch (err) {
      console.error(err);
      setMsg("Failed to load task history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const deleteForever = async (taskId) => {
    const ok = window.confirm(
      "This will permanently delete the task.\nThis action cannot be undone."
    );
    if (!ok) return;

    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to delete task.");
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container">Loading history...</div>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <div className="container">
        <h2>Task History</h2>
        <Link to="/dashboard">← Back to Dashboard</Link>

        {msg && <p style={{ marginTop: 10 }}>{msg}</p>}

        <div className="card" style={{ marginTop: 16 }}>
          {tasks.length === 0 ? (
            <p>No completed tasks yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {tasks.map((task) => (
                <div key={task._id} className="taskItem">
                  <div style={{ flex: 1 }}>
                    <div className="taskTitle">
                      {task.title}
                      <span className="badge ok">completed</span>
                    </div>

                    <div className="taskMeta">
                      Completed on{" "}
                      <b>{task.updatedAt?.slice(0, 10) || "—"}</b>
                    </div>

                    {task.description && (
                      <div style={{ marginTop: 6 }}>
                        {task.description}
                      </div>
                    )}
                  </div>

                  <div style={{ minWidth: 160 }}>
                    <button
                      className="danger"
                      onClick={() => deleteForever(task._id)}
                    >
                      🗑 Delete Forever
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default History;
