import React, { useState, useEffect } from "react";
import { API_BASE } from '../api/apiClient';

export default function GenerateSuppliesReportModal({ isOpen, onClose, onSubmit }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [categories, setCategories] = useState([]);

  const [formData, setFormData] = useState({
    categories: [],
  });

  // Fetch categories
  useEffect(() => {
    if (!isOpen) return;

    // Fetch categories
    fetch(`${API_BASE}/supplies`, {
      headers: {
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const uniqueCategories = [...new Set(data.map(s => s.category).filter(Boolean))];
          setCategories(uniqueCategories.map(c => ({ value: c, label: c })));
        }
      })
      .catch((err) => {
        console.error("Error fetching categories:", err);
      });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    
    // Reset form when modal opens
    setCurrentStep(1);
    setFormData({
      categories: [],
    });
    setErrors({});
  }, [isOpen]);

  const handleCategoryToggle = (category) => {
    setFormData((prev) => {
      const isCurrentlySelected = prev.categories.includes(category);
      
      if (category === "All") {
        if (isCurrentlySelected) {
          return { ...prev, categories: [] };
        } else {
          return { ...prev, categories: [] };
        }
      } else {
        let newCategories;
        if (isCurrentlySelected) {
          newCategories = prev.categories.filter((c) => c !== category);
        } else {
          newCategories = [...prev.categories, category];
        }
        return { ...prev, categories: newCategories };
      }
    });
  };

  const validateStep1 = () => {
    const newErrors = {};
    // No validation needed for supplies report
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
    const reportData = {
      categories: formData.categories.length === 0 ? categories.map((c) => c.value) : formData.categories,
    };

    onSubmit(reportData);
    handleCloseModal();
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      categories: [],
    });
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  const isCategoryAllSelected = formData.categories.length === 0;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        
        {/* Step Indicator - Fixed at top */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-16">
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
              }`}>
                Report Filters
              </p>
            </div>
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"
              }`}>
                Review
              </p>
            </div>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="py-6 px-6 overflow-y-auto flex-1">
          {currentStep === 1 && (
            <div className="space-y-6">
              {/* Category Coverage */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 uppercase tracking-wide">Category Coverage</h3>
                <div className="flex flex-wrap gap-2">
                  {/* All Button */}
                  <button
                    type="button"
                    onClick={() => handleCategoryToggle("All")}
                    className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${
                      isCategoryAllSelected
                        ? "bg-mainTertiary text-white border-mainTertiary"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    All
                  </button>

                  {/* Individual Categories */}
                  {categories.map((category) => (
                    <button
                      key={category.value}
                      type="button"
                      onClick={() => handleCategoryToggle(category.value)}
                      className={`px-3 py-1 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${
                        formData.categories.includes(category.value)
                          ? "bg-main text-white border-main"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {category.label}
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

              {/* Summary */}
              <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Categories</p>
                  <div className="flex flex-wrap gap-2">
                    {formData.categories.length === 0 ? (
                      <span className="text-base font-medium text-gray-900">All Categories</span>
                    ) : (
                      formData.categories.map((category) => (
                        <span
                          key={category}
                          className="px-3 py-1 bg-main text-white rounded-full text-xs font-medium uppercase tracking-wide"
                        >
                          {categories.find((c) => c.value === category)?.label || category}
                        </span>
                      ))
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
