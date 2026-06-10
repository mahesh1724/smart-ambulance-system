import { useState } from "react";
import Layout from "../../components/Layout";
import api from "../../api/axios";

function CreateHeadHospitals() {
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

  const resetForm = () => {
    setFormData({
      password: "",
      full_name: "",
      email: "",
      phone: "",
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
        role: "head_hospitals",
        is_active: true,
      });

      setCreatedUser(response.data);

      setMessage(
        `Head of Hospitals created successfully. Login ID / Employee ID: ${
          response.data.employee_code || "-"
        }`
      );

      resetForm();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          JSON.stringify(err.response?.data) ||
          "Failed to create account."
      );
    }
  };

  return (
    <Layout>
      <div className="page">
        <h1>Create Head of Hospitals</h1>

        {message && <div className="success-box">{message}</div>}
        {error && <div className="error-box">{error}</div>}

        {createdUser && (
          <div className="success-box">
            <p>
              <b>Login ID / Employee ID:</b>{" "}
              {createdUser.employee_code || "-"}
            </p>
            <p>
              Use this Employee ID for login. Username is not used in the
              frontend.
            </p>
          </div>
        )}

        <div className="table-card">
          <form onSubmit={handleSubmit}>
            <label>Full Name</label>
            <input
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

export default CreateHeadHospitals;