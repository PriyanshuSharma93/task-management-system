import { useEffect, useState } from "react";
import api from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import { initTheme } from "../utils/theme";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    initTheme();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    try {
      const res = await api.post("/auth/login", { email, password });

      localStorage.setItem("token", res.data.token);
      navigate("/dashboard");
    } catch (err) {
      setMsg(err?.response?.data?.message || "Login failed");
    }
  };

  return (
    <div
      className="fadeIn"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: 420 }}>
        <h2 style={{ textAlign: "center", marginTop: 0 }}>Welcome Back 👋</h2>
        <p style={{ textAlign: "center", color: "#6b7280" }}>
          Login to manage your tasks
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ marginTop: 14 }}>
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            className="primary"
            style={{ width: "100%", marginTop: 20 }}
          >
            Login
          </button>
        </form>

        {msg && (
          <p style={{ marginTop: 12, color: "#ef4444", textAlign: "center" }}>
            {msg}
          </p>
        )}

        <p style={{ marginTop: 14, textAlign: "center" }}>
          Don’t have an account?{" "}
          <Link to="/register">
            <b>Register</b>
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
