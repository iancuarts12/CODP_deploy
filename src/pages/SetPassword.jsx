import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaLock, FaEye, FaEyeSlash, FaCheck } from "react-icons/fa";
import { handleInputWithoutEmoji } from '../utils/validation';
import { API_BASE } from '../api/apiClient';

export default function SetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [emojiError, setEmojiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Get user data from navigation state or localStorage
  const userID = location.state?.userID || localStorage.getItem("tempUserID");
  const userName = location.state?.userName || localStorage.getItem("tempUserName");
  // eslint-disable-next-line no-unused-vars
  const userRole = location.state?.userRole || localStorage.getItem("tempUserRole");
  const departmentID = location.state?.departmentID || localStorage.getItem("tempDepartmentID");
  const departmentName = location.state?.departmentName || localStorage.getItem("tempDepartmentName");
  const departmentCode = location.state?.departmentCode || localStorage.getItem("tempDepartmentCode");

  useEffect(() => {
    // If no user data, redirect to login
    if (!userID) {
      navigate("/login");
    }
  }, [userID, navigate]);

  const validatePassword = (pass) => {
    if (pass.length < 8) {
      return "Password must be at least 8 characters long";
    }
    if (!/[A-Z]/.test(pass)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/[a-z]/.test(pass)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/[0-9]/.test(pass)) {
      return "Password must contain at least one number";
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pass)) {
      return "Password must contain at least one special character (!@#$%^&*...)";
    }
    return null;
  };

  // Check individual password requirements
  const passwordRequirements = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Validate password
    const validationError = validatePassword(password);
    if (validationError) {
      setError(validationError);
      return;
    }

    // Check if passwords match
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/set-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userID, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to set password");
        return;
      }

      // Clear temp storage
      localStorage.removeItem("tempUserID");
      localStorage.removeItem("tempUserName");
      localStorage.removeItem("tempUserRole");
      localStorage.removeItem("tempDepartmentID");
      localStorage.removeItem("tempDepartmentName");
      localStorage.removeItem("tempDepartmentCode");

      // Navigate to success page with user data (use data from response if available, otherwise use state)
      navigate("/password-success", {
        state: {
          userID: data.userID,
          userName: data.user.name,
          userRole: data.user.accessRole,
          departmentID: data.user.departmentID || departmentID,
          departmentName: data.user.departmentName || departmentName,
          departmentCode: data.user.departmentCode || departmentCode,
          employeeInternalID: data.user.employeeInternalID,
        },
      });
    } catch (err) {
      setError("Connection error. Please try again.");
      console.error("Set password error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex w-screen overflow-x-hidden">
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

        {/* Set Password Form Section */}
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
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[2.5em] mb-4 tracking-wider sm:tracking-widest text-main text-center font-black leading-tight">
              SET PASSWORD
            </h1>
            
            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl lg:text-lg mt-2 sm:mt-3 md:mt-[-0.5em] text-secondary text-center mb-6 sm:mb-8 md:mb-12">
              Welcome{userName ? `, ${userName}` : ""}! Please set your new password.
            </p>

            {/* Error Message */}
            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}

            {/* Password Requirements */}
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
              <p className="font-semibold mb-2 text-blue-800">Password requirements:</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition ${
                    passwordRequirements.minLength 
                      ? 'bg-green border-green' 
                      : 'bg-white border-gray-400'
                  }`}>
                    {passwordRequirements.minLength && (
                      <FaCheck className="text-white text-xs" />
                    )}
                  </div>
                  <span className={`text-xs ${passwordRequirements.minLength ? 'text-green-700 font-medium' : 'text-gray-700'}`}>
                    At least 8 characters
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition ${
                    passwordRequirements.hasUppercase 
                      ? 'bg-green border-green' 
                      : 'bg-white border-gray-400'
                  }`}>
                    {passwordRequirements.hasUppercase && (
                      <FaCheck className="text-white text-xs" />
                    )}
                  </div>
                  <span className={`text-xs ${passwordRequirements.hasUppercase ? 'text-green-700 font-medium' : 'text-gray-700'}`}>
                    One uppercase letter
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition ${
                    passwordRequirements.hasLowercase 
                      ? 'bg-green border-green' 
                      : 'bg-white border-gray-400'
                  }`}>
                    {passwordRequirements.hasLowercase && (
                      <FaCheck className="text-white text-xs" />
                    )}
                  </div>
                  <span className={`text-xs ${passwordRequirements.hasLowercase ? 'text-green-700 font-medium' : 'text-gray-700'}`}>
                    One lowercase letter
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition ${
                    passwordRequirements.hasNumber 
                      ? 'bg-green border-green' 
                      : 'bg-white border-gray-400'
                  }`}>
                    {passwordRequirements.hasNumber && (
                      <FaCheck className="text-white text-xs" />
                    )}
                  </div>
                  <span className={`text-xs ${passwordRequirements.hasNumber ? 'text-green-700 font-medium' : 'text-gray-700'}`}>
                    One number
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition ${
                    passwordRequirements.hasSpecial 
                      ? 'bg-green border-green' 
                      : 'bg-white border-gray-400'
                  }`}>
                    {passwordRequirements.hasSpecial && (
                      <FaCheck className="text-white text-xs" />
                    )}
                  </div>
                  <span className={`text-xs ${passwordRequirements.hasSpecial ? 'text-green-700 font-medium' : 'text-gray-700'}`}>
                    One special character (!@#$%^&*...)
                  </span>
                </div>
              </div>
            </div>

            {/* Form Inputs */}
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5 md:space-y-6 mb-6 sm:mb-8 md:mb-12">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                  <FaLock className="text-secondary text-base sm:text-lg" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="New Password"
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

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                  <FaLock className="text-secondary text-base sm:text-lg" />
                </div>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full pl-10 sm:pl-12 pr-12 sm:pr-14 py-3 sm:py-3.5 md:py-4 text-sm sm:text-base border-2 border-secondary rounded-lg focus:outline-none focus:ring-2 focus:ring-main focus:border-main transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 sm:pr-4 flex items-center text-secondary hover:text-main transition cursor-pointer"
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? (
                    <FaEyeSlash className="text-base sm:text-lg" />
                  ) : (
                    <FaEye className="text-base sm:text-lg" />
                  )}
                </button>
              </div>

              {/* Submit Button */}
              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-main text-white py-3 sm:py-3.5 md:py-4 rounded-lg tracking-wider sm:tracking-widest hover:opacity-90 active:opacity-80 transition cursor-pointer text-sm sm:text-base font-semibold min-h-[44px] sm:min-h-[48px] disabled:opacity-50"
              >
                {loading ? "SETTING PASSWORD..." : "SET PASSWORD"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
