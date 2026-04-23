import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaUser, FaLock, FaEye, FaEyeSlash } from "react-icons/fa";
import { handleInputWithoutEmoji } from '../utils/validation';
import { API_BASE } from '../api/apiClient';

function LoginLoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-main">
      {/* Logo */}
      <img
        src="./src/assets/images/codp-logo.svg"
        alt="EDPS-Logo"
        className="w-56 sm:w-64 mb-10 brightness-0 invert"
      />

      {/* Spinner */}
      <div className="relative w-16 h-16 mb-6">
        <div className="absolute inset-0 rounded-full border-4 border-white/20" />
        <div className="absolute inset-0 rounded-full border-4 border-t-white border-r-transparent border-b-transparent border-l-transparent animate-spin" />
      </div>

      {/* Text */}
      <p className="text-white text-base font-semibold tracking-widest uppercase animate-pulse">
        Logging in...
      </p>
    </div>
  );
}

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [emojiError, setEmojiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    const userID = localStorage.getItem("userID");
    const userRole = localStorage.getItem("userRole");
    
    if (userID && userRole) {
      // User is already logged in, redirect to appropriate page
      if (userRole === "documentViewer") {
        navigate("/documents", { replace: true });
      } else if (userRole === "propertyViewer") {
        navigate("/properties", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Login failed");
        return;
      }

      // Check if user needs to change password (temporary password or first login)
      if (data.requirePasswordChange) {
        // Store temp user data for set-password page
        localStorage.setItem("tempUserID", data.userID);
        localStorage.setItem("tempUserName", data.user.name);
        localStorage.setItem("tempUserRole", data.user.accessRole);
        localStorage.setItem("tempDepartmentID", data.user.departmentID || "");
        localStorage.setItem("tempDepartmentName", data.user.departmentName || "");
        localStorage.setItem("tempDepartmentCode", data.user.departmentCode || "");
        
        // Navigate to set-password page
        navigate("/set-password", {
          state: {
            userID: data.userID,
            userName: data.user.name,
            userRole: data.user.accessRole,
            departmentID: data.user.departmentID,
            departmentName: data.user.departmentName,
            departmentCode: data.user.departmentCode,
            isPasswordReset: true,
          },
        });
        return;
      }

      // Store user info in localStorage
      localStorage.setItem("userID", data.userID);
      localStorage.setItem("userName", data.user.name);
      localStorage.setItem("userRole", data.user.accessRole);
      localStorage.setItem("departmentID", data.user.departmentID);
      localStorage.setItem("departmentName", data.user.departmentName || "");
      localStorage.setItem("departmentCode", data.user.departmentCode || "");
      localStorage.setItem("employeeInternalID", data.user.employeeInternalID || "");

      // Redirect based on role
      if (data.user.accessRole === "documentViewer") {
        navigate("/documents", { replace: true });
      } else if (data.user.accessRole === "propertyViewer") {
        navigate("/properties", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError("Connection error. Make sure the server is running on port 5001.");
      console.error("Login error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex w-screen overflow-x-hidden">
      {loading && <LoginLoadingOverlay />}
      {/* Main container */}
      <div className="relative w-full flex flex-col lg:flex-row items-center lg:items-stretch">
        
        {/* Illustration Section - Hidden on mobile, visible on desktop */}
        <div className="hidden lg:flex relative w-1/2 bg-main items-center justify-center px-8">
          <div className="w-full max-w-[1000px]">
            <img 
              src="./src/assets/images/login-illustration.svg" 
              alt="Illustration" 
              className="w-full h-auto object-contain max-h-[800px]"
            />
          </div>
        </div>

        {/* Login Form Section */}
        <div className="relative w-full lg:w-1/2 bg-white flex items-center justify-center px-4 sm:px-6 md:px-8 lg:px-16 py-8 sm:py-12 md:py-16 lg:py-0 min-h-screen lg:min-h-auto">
          <div className="bg-white w-full max-w-[500px] p-6 sm:p-8 md:p-10 lg:p-12 rounded-2xl shadow-lg lg:shadow-none">
            {/* Logo */}
            <div className="w-full flex justify-center mb-6 sm:mb-8 md:mb-10">
              <img 
                src="./src/assets/images/codp-logo.svg" 
                alt="EDPS-Logo" 
                className="w-56 sm:w-64 md:w-72 lg:w-80 h-auto"
              />
            </div>
            
            {/* Welcome Heading */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[3.5em] tracking-wider sm:tracking-widest text-main text-center font-black leading-tight">
              WELCOME
            </h1>
            
            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl lg:text-lg mt-2 sm:mt-3 md:mt-[-0.5em] text-secondary text-center mb-6 sm:mb-8 md:mb-12">
              Please enter your credentials.
            </p>

            {/* Error Message */}
            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}
            
            {/* Emoji Error Message */}
            {emojiError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-600 text-sm font-medium">{emojiError}</p>
              </div>
            )}

            {/* Form Inputs */}
            <form onSubmit={handleLogin} className="space-y-4 sm:space-y-5 md:space-y-6 mb-6 sm:mb-8 md:mb-12">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                  <FaUser className="text-secondary text-base sm:text-lg" />
                </div>
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => handleInputWithoutEmoji(
                    e,
                    setUsername,
                    (msg) => {
                      setEmojiError(msg);
                      setTimeout(() => setEmojiError(""), 3000);
                    }
                  )}
                  required
                  className="w-full pl-10 sm:pl-12 pr-4 py-3 sm:py-3.5 md:py-4 text-sm sm:text-base border-2 border-secondary rounded-lg focus:outline-none focus:ring-2 focus:ring-main focus:border-main transition"
                />
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                  <FaLock className="text-secondary text-base sm:text-lg" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 sm:pl-12 pr-12 sm:pr-14 py-3 sm:py-3.5 md:py-4 text-sm sm:text-base border-2 border-secondary rounded-lg focus:outline-none focus:ring-2 focus:ring-main focus:border-main transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 sm:pr-4 flex items-center text-secondary hover:text-main transition cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <FaEyeSlash className="text-base sm:text-lg" />
                  ) : (
                    <FaEye className="text-base sm:text-lg" />
                  )}
                </button>
              </div>

              {/* Login Button */}
              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-main text-white py-3 sm:py-3.5 md:py-4 rounded-lg tracking-wider sm:tracking-widest hover:opacity-90 active:opacity-80 transition cursor-pointer text-sm sm:text-base font-semibold min-h-[44px] sm:min-h-[48px] disabled:opacity-50"
              >
                LOGIN
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
