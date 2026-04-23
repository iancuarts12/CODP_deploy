import React, { useState } from "react";
import { IoClose } from "react-icons/io5";

export default function GenerateDocumentReportModal({ isOpen, onClose, onSubmit }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});

  // Document types and statuses
  const documentTypes = [
    { value: "endorsement", label: "Endorsement" },
    { value: "memorandum", label: "Memorandum" },
    { value: "letters", label: "Letters" },
    { value: "disposition", label: "Disposition" },
    { value: "propertyDocument", label: "Property Document" },
    { value: "others", label: "Others" },
  ];

  const statusOptions = [
    { value: "Ongoing", label: "Ongoing", color: "bg-yellow text-yellowDark" },
    { value: "Completed", label: "Completed", color: "bg-green text-greenDark" },
    { value: "For Archival", label: "For Archival", color: "bg-orange text-orangeDark" },
    { value: "Archived", label: "Archived", color: "bg-red text-redDark" },
  ];

  const [formData, setFormData] = useState({
    startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    documentTypes: [],
    statuses: [],
  });

  React.useEffect(() => {
    if (!isOpen) return;
    
    // Reset form when modal opens
    setCurrentStep(1);
    setFormData({
      startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
      documentTypes: [],
      statuses: [],
    });
    setErrors({});
  }, [isOpen]);

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleDocumentTypeToggle = (type) => {
    setFormData((prev) => {
      const isCurrentlySelected = prev.documentTypes.includes(type);
      
      if (type === "All") {
        // If "All" is clicked
        if (isCurrentlySelected) {
          // If "All" was selected, deselect it
          return { ...prev, documentTypes: [] };
        } else {
          // If "All" was not selected, deselect all specific types
          return { ...prev, documentTypes: [] };
        }
      } else {
        // If a specific type is clicked
        let newTypes;
        if (isCurrentlySelected) {
          // Remove the type
          newTypes = prev.documentTypes.filter((t) => t !== type);
        } else {
          // Add the type
          newTypes = [...prev.documentTypes, type];
        }
        // If no types are selected, "All" is implicitly selected
        return { ...prev, documentTypes: newTypes };
      }
    });
  };

  const handleStatusToggle = (status) => {
    setFormData((prev) => {
      const isCurrentlySelected = prev.statuses.includes(status);
      
      if (status === "All") {
        // If "All" is clicked, clear all specific statuses
        return { ...prev, statuses: [] };
      } else {
        // If a specific status is clicked
        let newStatuses;
        if (isCurrentlySelected) {
          // Remove the status
          newStatuses = prev.statuses.filter((s) => s !== status);
        } else {
          // Add the status
          newStatuses = [...prev.statuses, status];
        }
        
        // Check if all statuses are now selected
        const allStatusValues = statusOptions.map(s => s.value);
        const allSelected = allStatusValues.every(s => newStatuses.includes(s));
        
        if (allSelected) {
          // If all statuses are selected, change to "All" (empty array)
          return { ...prev, statuses: [] };
        }
        
        return { ...prev, statuses: newStatuses };
      }
    });
  };

  const validateStep1 = () => {
    const newErrors = {};
    
    if (!formData.startDate) {
      newErrors.startDate = "Start date is required";
    }
    if (!formData.endDate) {
      newErrors.endDate = "End date is required";
    }
    if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
      newErrors.dateRange = "Start date must be before end date";
    }

    return newErrors;
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      const newErrors = validateStep1();
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }
      setCurrentStep(2);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = () => {
    // Prepare report data
    // Send empty arrays for "All" selections so the server skips those filters
    const reportData = {
      startDate: formData.startDate,
      endDate: formData.endDate,
      documentTypes: formData.documentTypes, // empty = All (no filter applied server-side)
      statuses: formData.statuses,           // empty = All (no filter applied server-side)
    };

    onSubmit(reportData);
    handleCloseModal();
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
      documentTypes: [],
      statuses: [],
    });
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  const isDocumentTypeAllSelected = formData.documentTypes.length === 0;
  const isStatusAllSelected = formData.statuses.length === 0;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        
        {/* Step Indicator - Fixed at top */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-12 sm:h-16">
            <div className="w-full h-full">
              <p className={`text-xs sm:text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
              }`}>
                Report Filters
              </p>
            </div>
            <div className="w-full h-full">
              <p className={`text-xs sm:text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"
              }`}>
                Review
              </p>
            </div>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="py-4 sm:py-6 px-4 sm:px-6 overflow-y-auto flex-1">
          {currentStep === 1 && (
            <div className="space-y-4 sm:space-y-6">
              {/* Date Range */}
              <div className="space-y-3 sm:space-y-4">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 uppercase tracking-wide">Date Range</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Start Date
                    </label>
                    <input
                      type="date"
                      name="startDate"
                      value={formData.startDate}
                      onChange={handleDateChange}
                      max={new Date().toISOString().split("T")[0]}
                      className={`px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 text-sm ${
                        errors.startDate ? "border-red-500" : "border-gray-300"
                      }`}
                      required
                    />
                    {errors.startDate && (
                      <p className="text-red-500 text-xs mt-1">{errors.startDate}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs sm:text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      End Date
                    </label>
                    <input
                      type="date"
                      name="endDate"
                      value={formData.endDate}
                      onChange={handleDateChange}
                      min={formData.startDate}
                      max={new Date().toISOString().split("T")[0]}
                      className={`px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 text-sm ${
                        errors.endDate ? "border-red-500" : "border-gray-300"
                      }`}
                      required
                    />
                    {errors.endDate && (
                      <p className="text-red-500 text-xs mt-1">{errors.endDate}</p>
                    )}
                  </div>
                </div>
                {errors.dateRange && (
                  <p className="text-red-500 text-xs">{errors.dateRange}</p>
                )}
              </div>

              {/* Document Type Coverage */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Document Type Coverage</h3>
                <div className="flex flex-wrap gap-2">
                  {/* All Button */}
                  <button
                    type="button"
                    onClick={() => handleDocumentTypeToggle("All")}
                    className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${
                      isDocumentTypeAllSelected
                        ? "bg-mainTertiary text-white border-mainTertiary"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    All
                  </button>

                  {/* Individual Document Types */}
                  {documentTypes.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => handleDocumentTypeToggle(type.value)}
                      className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${
                        formData.documentTypes.includes(type.value)
                          ? "bg-main text-white border-main"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status Coverage */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Status Coverage</h3>
                <div className="flex flex-wrap gap-2">
                  {/* All Button */}
                  <button
                    type="button"
                    onClick={() => handleStatusToggle("All")}
                    className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${
                      isStatusAllSelected
                        ? "bg-mainTertiary text-white border-mainTertiary"
                        : "bg-white text-gray-700"
                    }`}
                  >
                    All
                  </button>

                  {/* Individual Statuses */}
                  {statusOptions.map((status) => (
                    <button
                      key={status.value}
                      type="button"
                      onClick={() => handleStatusToggle(status.value)}
                      className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition cursor-pointer ${
                        formData.statuses.includes(status.value)
                          ? status.color
                          : "bg-white text-gray-700 border-2 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {status.label}
                    </button>
                  ))}
                </div>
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
                  type="button"
                  onClick={handleNextStep}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
                >
                  Next Step
                </button>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide mb-4">Review Report Settings</h3>

              {/* Date Range Summary */}
              <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Date Range</p>
                  <p className="text-base font-medium text-gray-900">
                    {new Date(formData.startDate).toLocaleDateString()} to {new Date(formData.endDate).toLocaleDateString()}
                  </p>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Document Types</p>
                  <div className="flex flex-wrap gap-2">
                    {formData.documentTypes.length === 0 ? (
                      <span className="text-base font-medium text-gray-900">All Document Types</span>
                    ) : (
                      formData.documentTypes.map((type) => (
                        <span
                          key={type}
                          className="px-3 py-1 bg-main text-white rounded-full text-xs font-medium uppercase tracking-wide"
                        >
                          {documentTypes.find((d) => d.value === type)?.label || type}
                        </span>
                      ))
                    )}
                  </div>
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
                          <span
                            key={status}
                            className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wide ${statusOption?.color || "bg-gray-200 text-gray-800"}`}
                          >
                            {status}
                          </span>
                        );
                      })
                    )}
                  </div>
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
                  Generate Report
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
