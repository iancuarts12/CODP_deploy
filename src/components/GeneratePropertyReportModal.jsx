import React, { useState, useEffect } from "react";
import { IoClose } from "react-icons/io5";

export default function GeneratePropertyReportModal({ isOpen, onClose, onSubmit }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [employees, setEmployees] = useState([]);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState("");

  const statusOptions = [
    { value: "Serviceable", label: "Serviceable", color: "bg-green text-greenDark" },
    { value: "Unserviceable", label: "Unserviceable", color: "bg-orange text-orangeDark" },
    { value: "For Repair", label: "For Repair", color: "bg-yellow text-yellowDark" },
    { value: "Condemned", label: "Condemned", color: "bg-red text-redDark" },
  ];

  const [formData, setFormData] = useState({
    reportType: "customRange",
    documentTypes: [],
    startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    year: new Date().getFullYear(),
    statuses: [],
    employeeIDs: [], // Empty means "All Employees"
  });

  useEffect(() => {
    if (isOpen) fetchEmployees();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentStep(1);
    setFormData({
      reportType: "customRange",
      documentTypes: [],
      startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
      year: new Date().getFullYear(),
      statuses: [],
      employeeIDs: [],
    });
    setEmployeeSearchTerm("");
    setErrors({});
  }, [isOpen]);

  const fetchEmployees = async () => {
    try {
      const userDepartmentID = localStorage.getItem('departmentID') || '';
      const userRole = localStorage.getItem('userRole') || '';
      const response = await fetch(`${API_BASE}/employees?departmentID=${userDepartmentID}`, {
        headers: {
          'x-user-role': userRole,
          'x-department-id': userDepartmentID,
        }
      });
      if (response.ok) {
        const data = await response.json();
        setEmployees(data.filter((emp) => emp.employeeStatus === "Active"));
      }
    } catch (err) {
      console.error("Error fetching employees:", err);
    }
  };

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleReportTypeChange = (type) => {
    setFormData((prev) => ({ ...prev, reportType: type }));
    setErrors({});
  };

  const handleStatusToggle = (status) => {
    setFormData((prev) => {
      if (status === "All") return { ...prev, statuses: [] };
      const isSelected = prev.statuses.includes(status);
      const newStatuses = isSelected
        ? prev.statuses.filter((s) => s !== status)
        : [...prev.statuses, status];
      const allSelected = statusOptions.every(s => newStatuses.includes(s.value));
      return { ...prev, statuses: allSelected ? [] : newStatuses };
    });
  };

  const handleDocumentTypeToggle = (type) => {
    setFormData((prev) => {
      if (type === "Both") return { ...prev, documentTypes: [] };
      const isSelected = prev.documentTypes.includes(type);
      const newTypes = isSelected
        ? prev.documentTypes.filter((t) => t !== type)
        : [...prev.documentTypes, type];
      if (newTypes.includes("PAR") && newTypes.includes("ICS")) return { ...prev, documentTypes: [] };
      return { ...prev, documentTypes: newTypes };
    });
  };

  const handleEmployeeToggle = (empId) => {
    setFormData((prev) => {
      const isSelected = prev.employeeIDs.includes(empId);
      return {
        ...prev,
        employeeIDs: isSelected
          ? prev.employeeIDs.filter((id) => id !== empId)
          : [...prev.employeeIDs, empId],
      };
    });
  };

  const handleSelectAllEmployees = () => {
    setFormData((prev) => ({ ...prev, employeeIDs: [] }));
  };

  const validateStep1 = () => {
    const newErrors = {};
    if (formData.reportType === "customRange") {
      if (!formData.startDate) newErrors.startDate = "Start date is required";
      if (!formData.endDate) newErrors.endDate = "End date is required";
      if (formData.startDate && formData.endDate && formData.startDate > formData.endDate)
        newErrors.dateRange = "Start date must be before end date";
    } else if (formData.reportType === "annualReport") {
      if (!formData.year) newErrors.year = "Year is required";
    }
    return newErrors;
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      const newErrors = validateStep1();
      if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
      setCurrentStep(2);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = () => {
    const reportData = {
      reportType: formData.reportType,
      documentTypes: formData.documentTypes.length === 0 ? ["PAR", "ICS"] : formData.documentTypes,
      statuses: formData.statuses.length === 0 ? statusOptions.map((s) => s.value) : formData.statuses,
      employeeIDs: formData.employeeIDs, // Empty array means "All Employees"
    };
    if (formData.reportType === "customRange") {
      reportData.startDate = formData.startDate;
      reportData.endDate = formData.endDate;
    } else {
      reportData.year = formData.year;
    }
    onSubmit(reportData);
    handleCloseModal();
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      reportType: "customRange",
      documentTypes: [],
      startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
      year: new Date().getFullYear(),
      statuses: [],
      employeeIDs: [],
    });
    setEmployeeSearchTerm("");
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  const isStatusAllSelected = formData.statuses.length === 0;
  const isDocumentTypeBothSelected = formData.documentTypes.length === 0;
  const isAllEmployeesSelected = formData.employeeIDs.length === 0;

  const filteredEmployees = employees.filter((emp) => {
    if (!employeeSearchTerm) return true;
    const term = employeeSearchTerm.toLowerCase();
    return (
      emp.employeeID.toLowerCase().includes(term) ||
      emp.firstName.toLowerCase().includes(term) ||
      emp.lastName.toLowerCase().includes(term) ||
      emp.position.toLowerCase().includes(term)
    );
  });

  const getSelectedEmployeeNames = () => {
    if (formData.employeeIDs.length === 0) return "All Employees";
    return formData.employeeIDs
      .map((id) => {
        const emp = employees.find((e) => e.id === id || e.employeeID === id);
        return emp ? `${emp.firstName} ${emp.lastName}` : id;
      })
      .join(", ");
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        
        {/* Step Indicator - Fixed at top */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-16">
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"}`}>
                Report Filters
              </p>
            </div>
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"}`}>
                Review
              </p>
            </div>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="py-6 px-6 overflow-y-auto flex-1">
          {currentStep === 1 && (
            <div className="space-y-6">
              {/* Report Type */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Report Type</h3>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="reportType" value="customRange" checked={formData.reportType === "customRange"} onChange={(e) => handleReportTypeChange(e.target.value)} className="w-4 h-4 text-red focus:ring-red focus:ring-2" />
                    <span className="text-sm font-medium text-gray-900 uppercase tracking-wide">Custom Range</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="reportType" value="annualReport" checked={formData.reportType === "annualReport"} onChange={(e) => handleReportTypeChange(e.target.value)} className="w-4 h-4 text-red focus:ring-red focus:ring-2" />
                    <span className="text-sm font-medium text-gray-900 uppercase tracking-wide">Annual Report</span>
                  </label>
                </div>
              </div>

              {/* Document Type */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Document Type</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleDocumentTypeToggle("Both")} className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${isDocumentTypeBothSelected ? "bg-mainTertiary text-white border-mainTertiary" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>Both</button>
                  <button type="button" onClick={() => handleDocumentTypeToggle("PAR")} className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${formData.documentTypes.includes("PAR") ? "bg-blue-500 text-white border-blue-500" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>PAR</button>
                  <button type="button" onClick={() => handleDocumentTypeToggle("ICS")} className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${formData.documentTypes.includes("ICS") ? "bg-purple-500 text-white border-purple-500" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>ICS</button>
                </div>
              </div>

              {/* Date Range or Year */}
              {formData.reportType === "customRange" ? (
                <>
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Date Range</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Start Date</label>
                        <input type="date" name="startDate" value={formData.startDate} onChange={handleDateChange} max={new Date().toISOString().split("T")[0]} className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.startDate ? "border-red-500" : "border-gray-300"}`} required />
                        {errors.startDate && <p className="text-red-500 text-xs mt-1">{errors.startDate}</p>}
                      </div>
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">End Date</label>
                        <input type="date" name="endDate" value={formData.endDate} onChange={handleDateChange} min={formData.startDate} max={new Date().toISOString().split("T")[0]} className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.endDate ? "border-red-500" : "border-gray-300"}`} required />
                        {errors.endDate && <p className="text-red-500 text-xs mt-1">{errors.endDate}</p>}
                      </div>
                    </div>
                    {errors.dateRange && <p className="text-red-500 text-xs">{errors.dateRange}</p>}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Year Selection</h3>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Year</label>
                    <select name="year" value={formData.year} onChange={handleDateChange} className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.year ? "border-red-500" : "border-gray-300"}`} required>
                      {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                    {errors.year && <p className="text-red-500 text-xs mt-1">{errors.year}</p>}
                  </div>
                </div>
              )}

              {/* Employee Filter - shown for both report types */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Employee Filter</h3>
                <input
                  type="text"
                  value={employeeSearchTerm}
                  onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                  placeholder="Search employees..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20"
                />
                <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                  <label className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100">
                    <input
                      type="checkbox"
                      checked={isAllEmployeesSelected}
                      onChange={handleSelectAllEmployees}
                      className="w-4 h-4 text-red rounded focus:ring-red"
                    />
                    <div>
                      <p className="text-sm font-semibold text-main">All Employees</p>
                      <p className="text-xs text-gray-500">Include all employees in report</p>
                    </div>
                  </label>
                  {filteredEmployees.length === 0 ? (
                    <p className="text-sm text-gray-400 italic px-4 py-3">No employees found</p>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <label key={emp.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0">
                        <input
                          type="checkbox"
                          checked={formData.employeeIDs.includes(emp.id)}
                          onChange={() => handleEmployeeToggle(emp.id)}
                          className="w-4 h-4 text-red rounded focus:ring-red"
                        />
                        <div>
                          <p className="text-sm font-semibold text-main">{emp.firstName} {emp.lastName}</p>
                          <p className="text-xs text-gray-500">{emp.position} &bull; {emp.employeeID}</p>
                        </div>
                      </label>
                    ))
                  )}
                </div>
                {formData.employeeIDs.length > 0 && (
                  <p className="text-xs text-gray-500">{formData.employeeIDs.length} employee{formData.employeeIDs.length !== 1 ? "s" : ""} selected</p>
                )}
              </div>

              {/* Status Coverage */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Status Coverage</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleStatusToggle("All")} className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${isStatusAllSelected ? "bg-mainTertiary text-white border-mainTertiary" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>All</button>
                  {statusOptions.map((status) => (
                    <button key={status.value} type="button" onClick={() => handleStatusToggle(status.value)} className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition cursor-pointer ${formData.statuses.includes(status.value) ? status.color : "bg-white text-gray-700 border-2 border-gray-300 hover:bg-gray-50"}`}>{status.label}</button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handleCloseModal} className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer">Cancel</button>
                <button type="button" onClick={handleNextStep} className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer">Next Step</button>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide mb-4">Review Report Settings</h3>
              <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Report Type</p>
                  <p className="text-base font-medium text-gray-900">{formData.reportType === "customRange" ? "Custom Range" : "Annual Report"}</p>
                </div>
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Document Type</p>
                  <div className="flex flex-wrap gap-2">
                    {formData.documentTypes.length === 0 ? (
                      <span className="text-base font-medium text-gray-900">Both (PAR & ICS)</span>
                    ) : (
                      formData.documentTypes.map((type) => (
                        <span key={type} className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wide ${type === "PAR" ? "bg-blue-500 text-white" : "bg-purple-500 text-white"}`}>{type}</span>
                      ))
                    )}
                  </div>
                </div>
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{formData.reportType === "customRange" ? "Date Range" : "Year"}</p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.reportType === "customRange"
                      ? `${new Date(formData.startDate).toLocaleDateString()} to ${new Date(formData.endDate).toLocaleDateString()}`
                      : formData.year}
                  </p>
                </div>
                <div className="border-t border-gray-200 pt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Employee Filter</p>
                    <p className="text-base font-medium text-gray-900">{getSelectedEmployeeNames()}</p>
                  </div>
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Statuses</p>
                  <div className="flex flex-wrap gap-2">
                    {formData.statuses.length === 0 ? (
                      <span className="text-base font-medium text-gray-900">All Statuses</span>
                    ) : (
                      formData.statuses.map((status) => {
                        const statusOption = statusOptions.find((s) => s.value === status);
                        return (
                          <span key={status} className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wide ${statusOption?.color || "bg-gray-200 text-gray-800"}`}>{status}</span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
              <div className="flex justify-between gap-3 pt-4">
                <div className="flex gap-3">
                  <button type="button" onClick={handleCloseModal} className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer">Cancel</button>
                  <button type="button" onClick={handlePreviousStep} className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer">Previous Step</button>
                </div>
                <button type="button" onClick={handleSubmit} className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer">Generate Report</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
