

import {Link, Navigate, useLocation} from "react-router-dom";
import {useContext, useState} from "react";
import axios from "axios";
import {UserContext} from "../UserContext.jsx";
import "./AuthForms.css";

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState('');
  const {setUser} = useContext(UserContext);
  const location = useLocation();
  async function handleLoginSubmit(ev) {
    ev.preventDefault();
    setError('');
    try {
      const {data} = await axios.post('/login', {email,password});
      setUser(data);
      setLoggedIn(true);
    } catch (e) {
      setError(e.response?.data?.error || 'Login failed. Please try again.');
    }
  }

  if (loggedIn) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mt-4 grow flex items-center justify-around">
      <div className="auth-panel mb-36">
        <h1 className="text-4xl text-center mb-4">Login</h1>
        {location.state?.registrationComplete && (
          <p className="text-center text-green-700" role="status">Registration successful. Please log in.</p>
        )}
        <form className="auth-form mt-3 mx-auto" onSubmit={handleLoginSubmit}>
          <input type="email"
                 className="auth-field"
                 placeholder="your@email.com"
                 value={email}
                 onChange={ev => setEmail(ev.target.value)} />
          <input type="password"
                 placeholder="password"
                 className="auth-field"
                 value={password}
                 onChange={ev => setPassword(ev.target.value)} />
          <button className="primary auth-submit" type="submit">Login</button>
          {error && <p className="mt-3 text-center text-red-600" role="alert">{error}</p>}
          <div className="auth-form-footer text-gray-500">
            Don&apos;t have an account yet? <Link className="underline text-black" to={'/register'}>Register now</Link>
          </div>
        </form>
      </div>
    </div>
  );
}