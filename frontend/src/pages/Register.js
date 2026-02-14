import { useEffect, useState } from "react";
import api from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import { initTheme } from "../utils/theme";

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [msg, setMsg] = useState("");

  useEffect(() => {
    initTheme();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    try {
      const res = await api.post("/auth/register", { name, email, password });
      localStorage.setItem("token", res.data.token);
      navigate("/dashboard");
    } catch (err) {
      setMsg(err?.response?.data?.message || "Registration failed");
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
      <div className="card" style={{ width: "100%", maxWidth: 460 }}>
        <h2 style={{ textAlign: "center", marginTop: 0 }}>Create Account 🚀</h2>
        <p style={{ textAlign: "center", color: "#6b7280" }}>
          Register to start managing tasks
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ marginTop: 14 }}>
            <label>Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
            />
          </div>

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
              placeholder="Create a strong password"
              required
            />
          </div>

          <button
            type="submit"
            className="primary"
            style={{ width: "100%", marginTop: 20 }}
          >
            Register
          </button>
        </form>

        {msg && (
          <p style={{ marginTop: 12, color: "#ef4444", textAlign: "center" }}>
            {msg}
          </p>
        )}

        <p style={{ marginTop: 14, textAlign: "center" }}>
          Already have an account?{" "}
          <Link to="/login">
            <b>Login</b>
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
