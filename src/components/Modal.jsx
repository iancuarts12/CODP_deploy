import React from "react";
import { IoClose } from "react-icons/io5";
import { FaTimes } from "react-icons/fa";
import { API_BASE } from '../api/apiClient';

export default function Modal({ isOpen, onClose, onSubmit, isEditMode = false, editData = null, positions = [] }) {
  const [currentStep, setCurrentStep] = React.useState(1);
  const [errors, setErrors] = React.useState({});
  const [departments, setDepartments] = React.useState([]);
  const [departmentPositions, setDepartmentPositions] = React.useState([]);
  const userRole = localStorage.getItem('userRole');

  const [formData, setFormData] = React.useState({
    employeeId: "",
    lastName: "",
    firstName: "",
    position: "",
    contactNo: "",
    departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
  });

  // Suggestions dropdown control for Position field
  const [showSuggestions, setShowSuggestions] = React.useState(false);

  // Fetch departments for superadmin
  React.useEffect(() => {
    const fetchDepartments = async () => {
      if (userRole === 'superadmin') {
        try {
          const response = await fetch(`${API_BASE}/departments`);
          if (response.ok) {
            const data = await response.json();
            setDepartments(data);
          }
        } catch (err) {
          console.error('Error fetching departments:', err);
        }
      }
    };

    if (isOpen) {
      fetchDepartments();
    }
  }, [isOpen, userRole]);

  // Fetch positions based on selected department
  React.useEffect(() => {
    const fetchPositionsByDepartment = async () => {
      if (!formData.departmentID) {
        console.log('No departmentID, clearing positions');
        setDepartmentPositions([]);
        return;
      }
      
      console.log('Fetching positions for departmentID:', formData.departmentID, 'Type:', typeof formData.departmentID);
      
      try {
        const url = `${API_BASE}/employees/positions/list?departmentID=${formData.departmentID}`;
        console.log('Fetch URL:', url);
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          console.log('Received positions for dept', formData.departmentID, ':', data);
          setDepartmentPositions(data);
        } else {
          console.error('Failed to fetch positions, status:', response.status);
        }
      } catch (err) {
        console.error('Error fetching positions:', err);
      }
    };

    if (isOpen) {
      fetchPositionsByDepartment();
    }
  }, [isOpen, formData.departmentID]);

  React.useEffect(() => {
    if (!isOpen) return;

    if (isEditMode && editData) {
      // Pre-fill form with employee data
      // Remove +63 prefix for display
      const displayContact = editData.contactNumber ? editData.contactNumber.replace(/^\+63/, '') : '';
      
      setFormData({
        employeeId: editData.employeeID || "",
        lastName: editData.lastName || "",
        firstName: editData.firstName || "",
        position: editData.position || "",
        contactNo: displayContact,
        departmentID: editData.departmentID || (userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1')),
      });
    } else {
      // Reset form for add mode
      setFormData({
        employeeId: "",
        lastName: "",
        firstName: "",
        position: "",
        contactNo: "",
        departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
      });
    }
    
    // Reset errors when modal opens
    setErrors({});
  }, [isOpen, isEditMode, editData]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    // Update value for all fields
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // If department changes, clear position field and fetch new positions
    if (name === "departmentID") {
      setFormData((prev) => ({
        ...prev,
        departmentID: value,
        position: "", // Clear position when department changes
      }));
      setDepartmentPositions([]); // Clear old positions
    }

    // If typing in Position, show suggestions
    if (name === "position") {
      setShowSuggestions(true);
    }

    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: null,
      }));
    }
  };

  const validateEmployeeID = (employeeID) => {
    // Accept any non-empty string (no specific format required)
    return employeeID && employeeID.trim().length > 0;
  };

  const validateContactNumber = (contactNo) => {
    // Must be exactly 10 digits
    const regex = /^\d{10}$/;
    return regex.test(contactNo);
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    const newErrors = {};

    // Validate all fields
    if (!formData.lastName.trim()) {
      newErrors.lastName = "Last name is required";
    }
    
    if (!formData.firstName.trim()) {
      newErrors.firstName = "First name is required";
    }
    
    if (!formData.position.trim()) {
      newErrors.position = "Position is required";
    }
    
    if (!formData.contactNo.trim()) {
      newErrors.contactNo = "Contact number is required";
    } else if (!validateContactNumber(formData.contactNo)) {
      newErrors.contactNo = "Contact number must be exactly 10 digits";
    }

    // Validate employee ID (required in both add and edit mode)
    if (!formData.employeeId.trim()) {
      newErrors.employeeId = "Employee ID is required";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setCurrentStep(2);
  };

  const handlePreviousStep = () => {
    setCurrentStep(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Prepare data for submission
    const submitData = {
      ...formData,
    };
    
    await onSubmit(submitData);
    
    setFormData({
      employeeId: "",
      lastName: "",
      firstName: "",
      position: "",
      contactNo: "",
      departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
    });
    setCurrentStep(1);
    setErrors({});
    onClose();
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      employeeId: "",
      lastName: "",
      firstName: "",
      position: "",
      contactNo: "",
      departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
    });
    setErrors({});
    onClose();
  };

  const handleBackgroundClick = (e) => {
    // Only close if clicking directly on the background (not dragging/selecting text)
    if (e.target === e.currentTarget) {
      handleCloseModal();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 animate-in fade-in duration-300" onMouseDown={handleBackgroundClick}>
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-11/12 max-h-90vh overflow-y-auto animate-in slide-in-from-bottom-4 duration-300" onClick={(e) => e.stopPropagation()}>

        {/* Step Indicator */}
        <div className=" border-b border-gray-200">
          <div className="flex items-center justify-between h-16">
            {/* Step 1 */}
            <div className="w-full h-full ">
              <p
                className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                  currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}
              >
                {isEditMode ? "Edit Employee" : "Employee Details"}
              </p>
            </div>

            {/* Step 2 */}
            <div className="w-full h-full">
              <p
                className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                  currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}
              >
                Review
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="py-6 px-6">
          {currentStep === 1 ? (
            // Step 1: Employee Details Form
            <form onSubmit={handleNextStep} className="space-y-6" autoComplete="off" spellCheck={false} autoCorrect="off">
              {/* Hidden field to help disable browser autofill */}
              <input type="text" name="__no_autofill" autoComplete="off" style={{ display: 'none' }} />
              
              {/* Department - Show first and only for superadmin */}
              {userRole === 'superadmin' && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="departmentID" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Department <span className="text-red-500">*</span>
                  </label>
                  {departments.length > 0 ? (
                    <select
                      id="departmentID"
                      name="departmentID"
                      value={formData.departmentID}
                      onChange={handleChange}
                      disabled={isEditMode}
                      className={`px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${isEditMode ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                        backgroundPosition: 'right 0.5rem center',
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '1.5em 1.5em',
                        appearance: 'none',
                      }}
                    >
                      <option value="">Select Department</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>
                          {dept.departmentName} ({dept.departmentCode})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="px-4 py-3 border border-gray-300 rounded-lg bg-gray-100">
                      Loading departments...
                    </div>
                  )}
                  {!isEditMode && <p className="text-xs text-gray-500">Select department first - other fields will be enabled</p>}
                  {isEditMode && <p className="text-xs text-gray-500">Department cannot be changed when editing an employee</p>}
                </div>
              )}

              {/* Employee ID */}
              <div className="flex flex-col gap-2">
                <label htmlFor="employeeId" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Employee ID
                </label>
                <input
                  type="text"
                  id="employeeId"
                  name="employeeId"
                  value={formData.employeeId}
                  onChange={handleChange}
                  disabled={(userRole === 'superadmin') && !formData.departmentID}
                  placeholder="Enter employee ID"
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.employeeId ? "border-red-500" : "border-gray-300"
                  } ${((userRole === 'superadmin') && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                />
                {errors.employeeId && (
                  <p className="text-red-500 text-xs mt-1">{errors.employeeId}</p>
                )}
              </div>

              {/* Last Name */}
              <div className="flex flex-col gap-2">
                <label htmlFor="lastName" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Last Name
                </label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  disabled={(userRole === 'superadmin') && !formData.departmentID}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.lastName ? "border-red-500" : "border-gray-300"
                  } ${((userRole === 'superadmin') && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  placeholder="Enter last name"
                  required
                />
                {errors.lastName && (
                  <p className="text-red-500 text-xs mt-1">{errors.lastName}</p>
                )}
              </div>

              {/* First Name */}
              <div className="flex flex-col gap-2">
                <label htmlFor="firstName" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  First Name
                </label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  disabled={(userRole === 'superadmin') && !formData.departmentID}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.firstName ? "border-red-500" : "border-gray-300"
                  } ${((userRole === 'superadmin') && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  placeholder="Enter first name"
                  required
                />
                {errors.firstName && (
                  <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>
                )}
              </div>

              {/* Position */}
              <div className="flex flex-col gap-2">
                <label htmlFor="position" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Position
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="position"
                    name="position"
                    list="positions-list"
                    value={formData.position}
                    onChange={handleChange}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 120)}
                    disabled={(userRole === 'superadmin') && !formData.departmentID}
                    className={`w-full px-4 py-3 pr-10 border rounded-lg block focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                      errors.position ? "border-red-500" : "border-gray-300"
                    } ${((userRole === 'superadmin') && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                    style={{
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      appearance: 'none'
                    }}
                    placeholder="Select or enter a position"
                    autoComplete="nope"
                    spellCheck={false}
                    required
                  />
                  
                  {formData.position && !((userRole === 'superadmin') && !formData.departmentID) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, position: "" }));
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                    >
                      <FaTimes size={16} />
                    </button>
                  )}
                  
                  {/* Only show datalist if department is selected and positions are loaded */}
                  {formData.departmentID && departmentPositions && departmentPositions.length > 0 && (
                    <datalist id="positions-list">
                      {departmentPositions.map((pos, idx) => (
                        <option key={idx} value={pos} />
                      ))}
                    </datalist>
                  )}

                  {/* Custom suggestions dropdown (reliable even when browser autofill interferes) */}
                  {showSuggestions && formData.departmentID && departmentPositions && departmentPositions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded shadow-md z-50 max-h-48 overflow-auto">
                      {departmentPositions
                        .filter((p) => p.toLowerCase().includes((formData.position || "").toLowerCase()))
                        .slice(0, 8)
                        .map((p, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onMouseDown={() => {
                              setFormData((prev) => ({ ...prev, position: p }));
                              setShowSuggestions(false);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-gray-50"
                          >
                            {p}
                          </button>
                        ))}
                    </div>
                  )}

                </div>
                {errors.position && (
                  <p className="text-red-500 text-xs mt-1">{errors.position}</p>
                )}
              </div>

              {/* Contact No */}
              <div className="flex flex-col gap-2">
                <label htmlFor="contactNo" className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Contact No.
                </label>
                <div className="flex items-center gap-2">
                  <span className="px-4 py-3 bg-gray-100 border border-gray-300 rounded-lg text-gray-700 font-medium">
                    +63
                  </span>
                  <input
                    type="tel"
                    id="contactNo"
                    name="contactNo"
                    value={formData.contactNo}
                    onChange={(e) => {
                      const numericValue = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setFormData((prev) => ({ ...prev, contactNo: numericValue }));
                      
                      // Clear error when user types
                      if (errors.contactNo) {
                        setErrors((prev) => ({ ...prev, contactNo: null }));
                      }
                    }}
                    disabled={(userRole === 'superadmin') && !formData.departmentID}
                    maxLength={10}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className={`flex-1 px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                      errors.contactNo ? "border-red-500" : "border-gray-300"
                    } ${((userRole === 'superadmin') && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                    placeholder="9171234567"
                    required
                  />
                </div>
                {errors.contactNo && (
                  <p className="text-red-500 text-xs mt-1">{errors.contactNo}</p>
                )}
                <p className="text-gray-500 text-xs">Enter 10-digit number (e.g., 9171234567)</p>
              </div>

              {/* Form Actions */}
              <div className="flex justify-between gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
                >
                  {isEditMode ? "Review Changes" : "Next Step"}
                </button>
              </div>
            </form>
          ) : (
            // Step 2: Review
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-6 space-y-5">
                {/* Department - Show for superadmin */}
                {userRole === 'superadmin' && (
                  <div className="border-b border-gray-200 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Department
                    </p>
                    <p className="text-base font-medium text-gray-900">
                      {departments.find(d => d.id === parseInt(formData.departmentID))?.departmentName || 'N/A'} 
                      {departments.find(d => d.id === parseInt(formData.departmentID))?.departmentCode && 
                        ` (${departments.find(d => d.id === parseInt(formData.departmentID))?.departmentCode})`
                      }
                    </p>
                  </div>
                )}

                {/* Employee ID */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Employee ID
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.employeeId}
                  </p>
                </div>

                {/* Last Name */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Last Name
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.lastName}
                  </p>
                </div>

                {/* First Name */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    First Name
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.firstName}
                  </p>
                </div>

                {/* Position */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Position
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.position}
                  </p>
                </div>

                {/* Contact No */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Contact No.
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    +63{formData.contactNo}
                  </p>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-between gap-3 pt-4">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePreviousStep}
                    className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                  >
                    Previous Step
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
                >
                  {isEditMode ? "Confirm Edit" : "Add Employee"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}