import { useState } from "react";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function CreateHeadAmbulances() {
  const [formData, setFormData] = useState({
    password: "",
    full_name: "",
    email: "",
    phone: "",
  });

  const [createdUser, setCreatedUser] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setCreatedUser(null);

    try {
      const response = await api.post("/users/", {
        ...formData,
        role: "head_ambulances",
        is_active: true,
      });

      setCreatedUser(response.data);
      setMessage("Head of Ambulances created successfully.");

      setFormData({
        password: "",
        full_name: "",
        email: "",
        phone: "",
      });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to create account"
      );
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>Create Head of Ambulances</h1>

        {message && <div className="success-box">{message}</div>}

        {createdUser && (
          <div className="success-box">
            <p>
              Login ID / Employee ID:{" "}
              <b>{createdUser.employee_code || "-"}</b>
            </p>
            <p>
              Username is automatically saved as Employee ID.
            </p>
          </div>
        )}

        {error && <div className="error-box">{error}</div>}

        <div className="table-card">
          <form onSubmit={handleSubmit}>
            <label>Full Name</label>
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              required
            />

            <label>Login ID / Employee ID</label>
            <input
              type="text"
              value="Auto-generated after creation"
              disabled
            />

            <label>Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
            />

            <label>Phone</label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              required
            />

            <label>Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
            />

            <br />
            <br />

            <button type="submit" className="live-btn">
              Create Head Account
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}

export default CreateHeadAmbulances;