import {Link, Navigate, useNavigate} from "react-router-dom";
import {useContext, useState} from "react";
import axios from "axios";
import {UserContext} from "../UserContext.jsx";
import "./AuthForms.css";

export default function Register() {
  const navigate = useNavigate();
  const {user, ready} = useContext(UserContext);
  const [name,setName] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [role,setRole] = useState('');
  const [error,setError] = useState('');

  async function registerUser(ev) {
    ev.preventDefault();
    setError('');
    try {
      await axios.post('/register', {name, email, password, role});
      navigate('/login', {state: {registrationComplete: true, role}});
    } catch (e) {
      setError(e.response?.data?.error || 'Registration failed. Please try again.');
    }
  }

  if (!ready) {
    return (
      <main className="registration-page" aria-busy="true">
        <p role="status">Checking your account…</p>
      </main>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="registration-page">
      <section className="registration-card" aria-labelledby="registration-title">
        <header className="registration-heading">
          <p>Join Agrosell</p>
          <h1 id="registration-title">Create your account</h1>
          <span>Connect with the people growing, sourcing, and delivering food.</span>
        </header>

        <form className="auth-form registration-form" onSubmit={registerUser}>
          <label className="auth-field-group">
            <span>Full name</span>
            <input
              type="text"
              className="auth-field"
              autoComplete="name"
              required
              placeholder="Your name"
              value={name}
              onChange={ev => setName(ev.target.value)}
            />
          </label>
          <label className="auth-field-group">
            <span>Email address</span>
            <input
              type="email"
              className="auth-field"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={ev => setEmail(ev.target.value)}
            />
          </label>
          <label className="auth-field-group">
            <span>Password</span>
            <input
              type="password"
              className="auth-field"
              autoComplete="new-password"
              required
              placeholder="Create a password"
              value={password}
              onChange={ev => setPassword(ev.target.value)}
            />
          </label>
          <label className="auth-field-group auth-role-field">
            <span>Your role</span>
            <select
              className="auth-field"
              required
              value={role}
              onChange={ev => setRole(ev.target.value)}
            >
              <option value="" disabled>Select the role that fits you</option>
              <option value="farmer">Farmer</option>
              <option value="vendor">Vendor</option>
              <option value="delivery">Delivery agent</option>
            </select>
            <small>Choose how you’ll take part in the Agrosell community.</small>
          </label>

          {error && <p className="registration-error" role="alert">{error}</p>}
          <button className="registration-submit" type="submit">Create account</button>
          <p className="registration-login">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </section>
    </main>
  );
}