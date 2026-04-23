import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { RiLogoutBoxLine } from "react-icons/ri";
import { apiClient } from "../api/apiClient";
import Toast from "./Toast";
import { API_BASE } from '../api/apiClient';

export default function Profile() {
  const [isOpen, setIsOpen] = useState(false);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Fetch user profile data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const userID = localStorage.getItem("userID");
        if (!userID) {
          navigate("/login");
          return;
        }

        const response = await apiClient.get(`${API_BASE}/profile/${userID}`);
        const data = await response.json();
        setUserData(data);
      } catch (error) {
        console.error("Failed to fetch user profile:", error);
        // Fallback to localStorage data if available
        const storedName = localStorage.getItem("userName");
        const storedRole = localStorage.getItem("userRole");
        if (storedName && storedRole) {
          setUserData({
            name: storedName,
            accessRole: storedRole,
            position: "Employee",
            username: "user",
            employeeID: "N/A",
            photo: null,
          });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      const userID = localStorage.getItem("userID");
      
      // Call the logout endpoint to log the action
      if (userID) {
        await fetch(`${API_BASE}/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userID }),
        });
      }
    } catch (error) {
      console.error('Logout logging error:', error);
      // Continue with logout even if logging fails
    } finally {
      // Clear all user-related data from local storage
      localStorage.removeItem("userID");
      localStorage.removeItem("userName");
      localStorage.removeItem("userRole");
      localStorage.removeItem("departmentID");
      localStorage.removeItem("departmentName");
      localStorage.removeItem("departmentCode");
      localStorage.removeItem("documentReport");
      sessionStorage.removeItem("generatedReport");
      sessionStorage.removeItem("reportType");
      navigate("/login");
    }
  };

  const handleChangePhoto = () => {
    // Close dropdown and open file explorer directly
    setIsOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setToast({ type: 'error', message: 'Please select a valid image file (JPEG, PNG, GIF, or WebP)' });
      return;
    }
    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: 'error', message: 'File size must be less than 5MB' });
      return;
    }

    // Upload immediately after selection
    setIsUploading(true);
    try {
      const userID = localStorage.getItem("userID");
      const result = await apiClient.updateProfilePhoto(userID, file);

      if (result.success) {
        setToast({ type: 'success', message: 'Profile photo updated successfully' });
        // Update userData with new photo path
        setUserData(prev => ({ ...prev, photo: result.photo }));
      } else {
        setToast({ type: 'error', message: result.error || 'Failed to update photo' });
      }
    } catch (error) {
      console.error('Upload error:', error);
      setToast({ type: 'error', message: 'Failed to upload photo' });
    } finally {
      setIsUploading(false);
      // Reset file input
      e.target.value = '';
    }
  };

  const getPhotoUrl = (photo) => {
    if (!photo) return null;
    // If photo is a data URL (old format), use it directly
    if (photo.startsWith('data:')) return photo;
    // If photo is a file path, prepend the API URL
    if (photo.startsWith('/storage/')) return `${API_BASE}${photo}`;
    return photo;
  };

  // Format access role string (e.g., documentViewer -> Document Viewer)
  const formatAccessRole = (role) => {
    if (!role) return "—";
    const spaced = role
      .replace(/([a-z])([A-Z])/g, "$1 $2") // camelCase to spaces
      .replace(/[_-]/g, " ") // underscores/hyphens to spaces
      .toLowerCase();
    return spaced
      .split(" ")
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(" ");
  };

  if (loading) {
    return (
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-main animate-pulse"></div>
    );
  }

  if (!userData) {
    return null;
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Profile Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 sm:gap-5 px-3 sm:px-5 py-3 rounded-lg hover:bg-gray-100 transition-all duration-200 border border-gray-200 cursor-pointer w-max"
      >
        {/* Name and Position - Hidden on mobile, visible on sm+ */}
        <div className="hidden sm:flex flex-col text-right whitespace-nowrap"> 
          <span className="text-main font-semibold text-lg lg:text-2xl">{userData.name}</span>
          <span className="text-mainSecondary font-semibold -mt-1 italic text-base lg:text-lg">{formatAccessRole(userData.accessRole)}</span>
        </div>
        
        {/* Picture  */}
        <div className="flex flex-col items-center gap-1">
          {/* Profile Picture */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-main flex items-center justify-center overflow-hidden">
            {userData.photo ? (
              <img
                src={getPhotoUrl(userData.photo)}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-white text-lg sm:text-2xl font-bold">
                {userData.name.charAt(0)}
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-white rounded-lg shadow-xl border border-gray-200 z-50">

          {/* Profile Details */}
          <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
            <div>
              <label className="text-mainSecondary text-xs font-semibold uppercase tracking-wide">
                Position:
              </label>
              <p className="text-main font-medium mt-1 text-sm sm:text-base break-words">
                {userData.position ?? "—"}
              </p>
            </div>

            <div>
              <label className="text-mainSecondary text-xs font-semibold uppercase tracking-wide">
                Username:
              </label>
              <p className="text-main font-medium mt-1 text-sm sm:text-base break-words">
                {userData.username}
              </p>
            </div>

            <div>
              <label className="text-mainSecondary text-xs font-semibold uppercase tracking-wide">
                Employee ID:
              </label>
              <p className="text-main font-medium mt-1 text-sm sm:text-base break-words">
                {userData.employeeID}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-3 sm:pt-4 border-t border-gray-200">
              <button
                onClick={handleChangePhoto}
                disabled={isUploading}
                className="w-full px-3 py-2.5 bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 text-gray-700 font-medium text-sm rounded-lg transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
              >
                {isUploading ? 'Uploading...' : 'Change Photo'}
              </button>
              <button
                onClick={handleLogout}
                className="flex flex-row justify-center items-center gap-2 w-full px-3 py-2.5 bg-red hover:bg-redHover text-white font-medium rounded-lg text-sm transition-all duration-200 cursor-pointer"
              >
                <RiLogoutBoxLine className="text-lg"/>
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
        className="hidden"
      />

      {/* Toast Notification */}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
