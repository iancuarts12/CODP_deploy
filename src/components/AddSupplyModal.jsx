import React, { useState, useEffect } from "react";
import { handleInputWithoutEmoji } from '../utils/validation';
import { FaTimes } from 'react-icons/fa';
import { API_BASE } from '../api/apiClient';

const SUPPLY_CATEGORIES = [
  "Writing Instruments",
  "Paper, Pads, Books, and Cards",
  "Envelopes and Folders",
  "Tapes and Clips",
  "Discs, Cassettes, and Flashdrives",
  "Printer Ink, Ribbon, and Cartridges",
  "Photocopier Toner and Supplies",
  "Non-Consumable Office Items",
  "Consumable Office Items",
  "Other Printed Forms and Documents",
  "Janitorial Supplies",
  "Technical Tools/Supplies",
];

export default function AddSupplyModal({ isOpen, onClose, onSuccess, showToast }) {
  const [errors, setErrors] = useState({});
  const [emojiError, setEmojiError] = useState("");
  const [existingUnits, setExistingUnits] = useState([]);
  const [existingSupplies, setExistingSupplies] = useState([]);
  const [showUnitSuggestions, setShowUnitSuggestions] = useState(false);
  const [unitInputRef, setUnitInputRef] = useState(null);
  const [showCategorySuggestions, setShowCategorySuggestions] = useState(false);
  const [categoryInputRef, setCategoryInputRef] = useState(null);

  const [formData, setFormData] = useState({
    supplyDescription: "",
    category: "",
    unit: "",
    quantity: "",
  });

  // Fetch existing units when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchExistingUnits();
    }
  }, [isOpen]);

  const fetchExistingUnits = async () => {
    try {
      const response = await fetch(`${API_BASE}/supplies`, {
        headers: {
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        }
      });
      if (response.ok) {
        const supplies = await response.json();
        // Extract unique units
        const units = [...new Set(supplies.map(s => s.unit).filter(u => u))];
        setExistingUnits(units.sort());
        // Store all supplies for duplicate checking
        setExistingSupplies(supplies);
      }
    } catch (err) {
      console.error('Error fetching units:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Block emojis
    handleInputWithoutEmoji(
      e,
      (cleanedValue) => {
        setFormData((prev) => ({ ...prev, [name]: cleanedValue }));
        
        // Check for duplicate supply description
        if (name === 'supplyDescription' && cleanedValue.trim()) {
          const duplicate = existingSupplies.find(
            supply => supply.supplyDescription.toLowerCase().trim() === cleanedValue.toLowerCase().trim()
          );
          
          if (duplicate) {
            setErrors((prev) => ({ 
              ...prev, 
              supplyDescription: "This supply already exists, consider editing the supply instead" 
            }));
          } else if (errors.supplyDescription === "This supply already exists, consider editing the supply instead") {
            // Clear the duplicate error if it was set
            setErrors((prev) => ({ ...prev, supplyDescription: null }));
          }
        }
      },
      (msg) => {
        setEmojiError(msg);
        setTimeout(() => setEmojiError(""), 3000);
      }
    );
    
    if (errors[name] && name !== 'supplyDescription') {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.supplyDescription.trim()) {
      newErrors.supplyDescription = "Supply description is required";
    } else {
      // Check for duplicate supply description
      const duplicate = existingSupplies.find(
        supply => supply.supplyDescription.toLowerCase().trim() === formData.supplyDescription.toLowerCase().trim()
      );
      
      if (duplicate) {
        newErrors.supplyDescription = "This supply already exists, consider editing the supply instead";
      }
    }
    
    if (!formData.category.trim()) {
      newErrors.category = "Category is required";
    }
    if (!formData.unit.trim()) {
      newErrors.unit = "Unit is required";
    }
    if (formData.quantity === "" || formData.quantity < 0) {
      newErrors.quantity = "Quantity must be 0 or greater";
    }

    return newErrors;
  };

  const handleSubmit = async () => {
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const actorUserID = localStorage.getItem('userID') || '';
      
      const res = await fetch(`${API_BASE}/supplies`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': actorUserID,
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (showToast) {
        if (data.merged) {
          showToast(`Quantity merged with existing supply "${formData.supplyDescription}"`);
        } else {
          showToast(`Supply "${formData.supplyDescription}" added`);
        }
      }
      onSuccess();
      handleCloseModal();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCloseModal = () => {
    setFormData({
      supplyDescription: "",
      category: "",
      unit: "",
      quantity: "",
    });
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="bg-main text-white px-6 py-4">
            <h2 className="text-xl font-semibold uppercase tracking-wide">Add Supply</h2>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-6 px-6">
          {/* Emoji Error Message */}
          {emojiError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-sm font-medium">{emojiError}</p>
            </div>
          )}
          
          <div className="space-y-6">
            {/* Category */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Category
              </label>
              <div className="relative">
                <input
                  ref={(el) => setCategoryInputRef(el)}
                  type="text"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  onFocus={() => setShowCategorySuggestions(true)}
                  onBlur={() => setTimeout(() => setShowCategorySuggestions(false), 200)}
                  className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.category ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Search or select category"
                  required
                />
                
                {formData.category && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, category: "" }));
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                  >
                    <FaTimes size={16} />
                  </button>
                )}
                
                {showCategorySuggestions && categoryInputRef && (
                  <div 
                    className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-[100] max-h-60 overflow-auto"
                    style={{
                      top: `${categoryInputRef.getBoundingClientRect().bottom + 4}px`,
                      left: `${categoryInputRef.getBoundingClientRect().left}px`,
                      width: `${categoryInputRef.getBoundingClientRect().width}px`,
                    }}
                  >
                    {SUPPLY_CATEGORIES
                      .filter((cat) => {
                        const searchLower = formData.category.toLowerCase();
                        return cat.toLowerCase().includes(searchLower);
                      })
                      .map((cat, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={() => {
                            setFormData((prev) => ({ ...prev, category: cat }));
                            setShowCategorySuggestions(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer"
                        >
                          <div className="font-medium text-gray-900">{cat}</div>
                        </button>
                      ))}
                    {SUPPLY_CATEGORIES.filter((cat) => {
                      const searchLower = formData.category.toLowerCase();
                      return cat.toLowerCase().includes(searchLower);
                    }).length === 0 && formData.category.trim() && (
                      <div className="px-4 py-3 text-gray-700 text-sm border-b border-gray-100">
                        <div className="flex items-start gap-2">
                          <svg className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <div>
                            <p className="font-medium text-gray-900">No matching categories</p>
                            <p className="text-xs text-gray-500 mt-1">Press Enter or click outside to use "<span className="font-medium">{formData.category}</span>" as a custom category</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {!formData.category.trim() && (
                      <div className="px-4 py-3 text-gray-500 text-sm">
                        Type to search or enter a custom category
                      </div>
                    )}
                  </div>
                )}
              </div>
              {errors.category && (
                <p className="text-red-500 text-xs mt-1">{errors.category}</p>
              )}
            </div>

            {/* Supply Description */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Supply Description
              </label>
              <input
                type="text"
                name="supplyDescription"
                value={formData.supplyDescription}
                onChange={handleChange}
                className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                  errors.supplyDescription ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Enter supply description"
                required
              />
              {errors.supplyDescription && (
                <p className="text-red-500 text-xs mt-1">{errors.supplyDescription}</p>
              )}
            </div>

            {/* Quantity */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Quantity
              </label>
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                min="0"
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                  errors.quantity ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Enter quantity"
                required
              />
              {errors.quantity && (
                <p className="text-red-500 text-xs mt-1">{errors.quantity}</p>
              )}
            </div>

            {/* Unit */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Unit
              </label>
              <div className="relative">
                <input
                  ref={(el) => setUnitInputRef(el)}
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  onFocus={() => setShowUnitSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowUnitSuggestions(false), 200)}
                  className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.unit ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Enter or select unit (e.g., pcs, box, kg)"
                  required
                />
                
                {formData.unit && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, unit: "" }));
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                  >
                    <FaTimes size={16} />
                  </button>
                )}
                
                {showUnitSuggestions && existingUnits.length > 0 && unitInputRef && (
                  <div 
                    className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-[100] max-h-60 overflow-auto"
                    style={{
                      top: `${unitInputRef.getBoundingClientRect().bottom + 4}px`,
                      left: `${unitInputRef.getBoundingClientRect().left}px`,
                      width: `${unitInputRef.getBoundingClientRect().width}px`,
                    }}
                  >
                    {existingUnits
                      .filter((unit) => {
                        const searchLower = formData.unit.toLowerCase();
                        return unit.toLowerCase().includes(searchLower);
                      })
                      .map((unit, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={() => {
                            setFormData((prev) => ({ ...prev, unit }));
                            setShowUnitSuggestions(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer"
                        >
                          <div className="font-medium text-gray-900">{unit}</div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
              {errors.unit && (
                <p className="text-red-500 text-xs mt-1">{errors.unit}</p>
              )}
            </div>
          </div>
        </div>

        {/* Footer - Fixed at bottom */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-between gap-4 flex-shrink-0">
          <button
            onClick={handleCloseModal}
            className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="px-6 py-3 rounded-lg font-semibold uppercase tracking-wide transition cursor-pointer bg-red text-white hover:bg-redHover"
          >
            Add Supply
          </button>
        </div>
      </div>
    </div>
  );
}
