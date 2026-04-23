import React, { useState, useEffect } from "react";
import { handleInputWithoutEmoji } from '../utils/validation';
import { FaMinus, FaPlus } from "react-icons/fa";

export default function EditSupplyModal({ isOpen, supply, onClose, onSuccess, showToast }) {
  const [errors, setErrors] = useState({});
  const [emojiError, setEmojiError] = useState("");

  const [formData, setFormData] = useState({
    supplyDescription: "",
    category: "",
    unit: "",
    quantity: 0,
  });

  useEffect(() => {
    if (isOpen && supply) {
      setFormData({
        supplyDescription: supply.supplyDescription || "",
        category: supply.category || "",
        unit: supply.unit || "",
        quantity: supply.quantity || 0,
      });
      setErrors({});
    }
  }, [isOpen, supply]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Block emojis
    handleInputWithoutEmoji(
      e,
      (cleanedValue) => {
        setFormData((prev) => ({ ...prev, [name]: cleanedValue }));
      },
      (msg) => {
        setEmojiError(msg);
        setTimeout(() => setEmojiError(""), 3000);
      }
    );
    
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleQuantityChange = (delta) => {
    setFormData((prev) => {
      const newQuantity = Math.max(0, parseInt(prev.quantity || 0) + delta);
      return { ...prev, quantity: newQuantity };
    });
    if (errors.quantity) {
      setErrors((prev) => ({ ...prev, quantity: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.supplyDescription.trim()) {
      newErrors.supplyDescription = "Supply description is required";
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
      
      const res = await fetch(`${API_BASE}/supplies/${supply.supplyID}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': actorUserID,
        },
        body: JSON.stringify({
          supplyDescription: formData.supplyDescription,
          category: formData.category,
          unit: formData.unit,
          quantity: formData.quantity,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (showToast) {
        if (data.merged) {
          showToast(`Supply merged with existing supply. Supply ID: ${data.supplyID}`);
        } else if (data.deleted) {
          showToast('Supply deleted (quantity reached zero)');
        } else {
          showToast('Supply updated successfully');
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
      quantity: 0,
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
            <h2 className="text-xl font-semibold uppercase tracking-wide">Edit Supply</h2>
            <p className="text-sm text-white/80 mt-1">Supply ID: {supply?.supplyID}</p>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-6 px-6">
          <div className="space-y-6">
            {/* Category (Read-only) */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Category
              </label>
              <input
                type="text"
                value={supply?.category || ""}
                disabled
                className="px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500">Category cannot be edited</p>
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

            {/* Unit */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Unit
              </label>
              <input
                type="text"
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                  errors.unit ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Enter unit (e.g., pcs, box, kg)"
                required
              />
              {errors.unit && (
                <p className="text-red-500 text-xs mt-1">{errors.unit}</p>
              )}
            </div>

            {/* Quantity with +/- buttons */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Quantity
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleQuantityChange(-1)}
                  className="p-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition cursor-pointer"
                  title="Decrease quantity"
                >
                  <FaMinus size={16} />
                </button>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                  min="0"
                  className={`flex-1 px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 text-center ${
                    errors.quantity ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Enter quantity"
                  required
                />
                <button
                  type="button"
                  onClick={() => handleQuantityChange(1)}
                  className="p-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition cursor-pointer"
                  title="Increase quantity"
                >
                  <FaPlus size={16} />
                </button>
              </div>
              {errors.quantity && (
                <p className="text-red-500 text-xs mt-1">{errors.quantity}</p>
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
            Update Supply
          </button>
        </div>
      </div>
    </div>
  );
}
