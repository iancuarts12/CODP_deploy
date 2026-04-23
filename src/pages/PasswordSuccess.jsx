import React, { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaCheckCircle } from "react-icons/fa";

export default function PasswordSuccess() {
  const navigate = useNavigate();
  const location = useLocation();

  // Get user data from navigation state
  const userID = location.state?.userID;
  const userName = location.state?.userName;
  const userRole = location.state?.userRole;
  const departmentID = location.state?.departmentID;
  const departmentName = location.state?.departmentName;
  const departmentCode = location.state?.departmentCode;
  const employeeInternalID = location.state?.employeeInternalID;

  useEffect(() => {
    // If no user data, redirect to login
    if (!userID) {
      navigate("/login");
    }
  }, [userID, navigate]);

  const handleProceed = () => {
    // Store user info in localStorage
    localStorage.setItem("userID", userID);
    localStorage.setItem("userName", userName);
    localStorage.setItem("userRole", userRole);
    localStorage.setItem("departmentID", departmentID || "");
    localStorage.setItem("departmentName", departmentName || "");
    localStorage.setItem("departmentCode", departmentCode || "");
    localStorage.setItem("employeeInternalID", employeeInternalID || "");

    // Redirect based on role
    if (userRole === "documentViewer") {
      navigate("/documents");
    } else {
      navigate("/dashboard");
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

        {/* Success Message Section */}
        <div className="relative w-full lg:w-1/2 bg-white flex items-center justify-center px-4 sm:px-6 md:px-8 lg:px-16 py-8 sm:py-12 md:py-16 lg:py-0 min-h-screen lg:min-h-auto">
          <div className="bg-white w-full max-w-[500px] p-6 sm:p-8 md:p-10 lg:p-12 rounded-2xl shadow-lg lg:shadow-none text-center">
            {/* Logo */}
            <div className="w-full flex justify-center mb-6 sm:mb-8 md:mb-10">
              <img 
                src="./src/assets/images/codp-logo.svg" 
                alt="EDPS-Logo" 
                className="w-56 sm:w-64 md:w-72 lg:w-80 h-auto"
              />
            </div>
            
            {/* Success Icon */}
            <div className="flex justify-center mb-6">
              <FaCheckCircle className="text-green-500 text-6xl sm:text-7xl md:text-8xl" />
            </div>
            
            {/* Success Heading */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[2.5em] tracking-wider sm:tracking-widest text-main text-center font-black leading-tight mb-4">
              SUCCESS!
            </h1>
            
            {/* Success Message */}
            <p className="text-base sm:text-lg md:text-xl text-secondary text-center mb-2">
              Your password has been set successfully.
            </p>
            <p className="text-sm sm:text-base text-gray-500 text-center mb-8 sm:mb-10 md:mb-12">
              You can now proceed to the application.
            </p>

            {/* Proceed Button */}
            <button 
              onClick={handleProceed}
              className="w-full bg-main text-white py-3 sm:py-3.5 md:py-4 rounded-lg tracking-wider sm:tracking-widest hover:opacity-90 active:opacity-80 transition cursor-pointer text-sm sm:text-base font-semibold min-h-[44px] sm:min-h-[48px]"
            >
              PROCEED
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
