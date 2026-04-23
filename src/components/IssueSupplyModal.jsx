import React, { useState, useEffect } from "react";
import { handleInputWithoutEmoji } from '../utils/validation';
import { FaTimes } from 'react-icons/fa';
import { API_BASE } from '../api/apiClient';

export default function IssueSupplyModal({ isOpen, onClose, onSuccess, showToast }) {
  const [errors, setErrors] = useState({});
  const [emojiError, setEmojiError] = useState("");
  const [employees, setEmployees] = useState([]);
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search states
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState("");
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeInputRef, setEmployeeInputRef] = useState(null);

  const [formData, setFormData] = useState({
    employeeID: "",
    supplyItems: [
      {
        supplyID: "",
        quantity: "",
        maxQuantity: 0,
        searchTerm: "",
        showSuggestions: false,
        dropdownPosition: "bottom", // Track dropdown position
      },
    ],
  });

  // Fetch employees and supplies
  useEffect(() => {
    if (isOpen) {
      const userDepartmentID = localStorage.getItem('departmentID') || '';
      const userRole = localStorage.getItem('userRole') || '';
      
      const headers = {
        'x-user-role': userRole,
        'x-department-id': userDepartmentID,
      };
      
      Promise.all([
        fetch(`${API_BASE}/employees?departmentID=${userDepartmentID}`, { headers }).then((res) => res.json()),
        fetch(`${API_BASE}/supplies`, { headers }).then((res) => res.json()),
      ])
        .then(([employeesData, suppliesData]) => {
          setEmployees(employeesData.filter(emp => emp.employeeStatus === 'Active'));
          setSupplies(suppliesData);
          setLoading(false);
        })
        .catch((err) => {
          console.error("Error fetching data:", err);
          setLoading(false);
        });
    }
  }, [isOpen]);

  const handleEmployeeChange = (e) => {
    setEmployeeSearchTerm(e.target.value);
    setShowEmployeeSuggestions(true);
    if (errors.employeeID) {
      setErrors((prev) => ({ ...prev, employeeID: null }));
    }
  };

  const selectEmployee = (emp) => {
    const fullName = `${emp.firstName} ${emp.lastName}`.trim();
    setFormData((prev) => ({ ...prev, employeeID: emp.employeeID }));
    setSelectedEmployee(emp);
    setEmployeeSearchTerm(fullName);
    setShowEmployeeSuggestions(false);
  };

  const handleSupplyChange = (index, field, value) => {
    const newSupplyItems = [...formData.supplyItems];
    
    if (field === "searchTerm") {
      newSupplyItems[index].searchTerm = value;
      newSupplyItems[index].showSuggestions = true;
    } else if (field === "supplyID") {
      const selectedSupply = supplies.find((s) => s.supplyID === parseInt(value));
      if (selectedSupply) {
        newSupplyItems[index] = {
          ...newSupplyItems[index],
          supplyID: value.toString(),
          quantity: "",
          maxQuantity: selectedSupply.quantity,
          searchTerm: `${selectedSupply.supplyDescription} - ${selectedSupply.category}`,
          showSuggestions: false,
        };
      }
    } else if (field === "quantity") {
      const qty = parseInt(value) || "";
      const maxQty = newSupplyItems[index].maxQuantity;
      if (value === "" || value === "0") {
        newSupplyItems[index].quantity = "";
      } else {
        newSupplyItems[index].quantity = Math.min(qty, maxQty);
      }
    } else if (field === "showSuggestions") {
      newSupplyItems[index].showSuggestions = value;
    } else if (field === "dropdownPosition") {
      newSupplyItems[index].dropdownPosition = value;
    }

    setFormData((prev) => ({ ...prev, supplyItems: newSupplyItems }));
    
    if (errors[`supplyItem_${index}`]) {
      setErrors((prev) => ({ ...prev, [`supplyItem_${index}`]: null }));
    }
  };

  const addSupplyItem = () => {
    setFormData((prev) => ({
      ...prev,
      supplyItems: [
        { supplyID: "", quantity: "", maxQuantity: 0, searchTerm: "", showSuggestions: false, dropdownPosition: "bottom" },
        ...prev.supplyItems,
      ],
    }));
  };

  const removeSupplyItem = (index) => {
    if (formData.supplyItems.length > 1) {
      setFormData((prev) => ({
        ...prev,
        supplyItems: prev.supplyItems.filter((_, i) => i !== index),
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.employeeID) {
      newErrors.employeeID = "Please select an employee";
    }

    formData.supplyItems.forEach((item, index) => {
      if (!item.supplyID) {
        newErrors[`supplyItem_${index}`] = "Please select a supply";
      } else if (!item.quantity || item.quantity <= 0) {
        newErrors[`supplyItem_${index}_quantity`] = "Quantity must be greater than 0";
      } else if (item.quantity > item.maxQuantity) {
        newErrors[`supplyItem_${index}_quantity`] = `Quantity cannot exceed ${item.maxQuantity}`;
      }
    });

    return newErrors;
  };

  const handleSubmit = async () => {
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      const actorUserID = localStorage.getItem("userID") || "";

      const res = await fetch(`${API_BASE}/supply-issuance`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": actorUserID,
        },
        body: JSON.stringify({
          employeeID: formData.employeeID,
          supplyItems: formData.supplyItems.map(({ supplyID, quantity }) => ({ supplyID, quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error('Issue supply error:', data);
        throw new Error(data.error || 'Failed to issue supplies');
      }

      // Open the generated PDF if available
      if (data.pdfPath) {
        window.open(`${API_BASE}${data.pdfPath}`, '_blank');
      }

      if (showToast) {
        const employeeName = selectedEmployee 
          ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}` 
          : formData.employeeID;
        showToast(`Supplies issued successfully to ${employeeName}`);
      }
      onSuccess();
      handleCloseModal();
    } catch (err) {
      console.error('Issue supply error:', err);
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setFormData({
      employeeID: "",
      supplyItems: [{ supplyID: "", quantity: "", maxQuantity: 0, searchTerm: "", showSuggestions: false, dropdownPosition: "bottom" }],
    });
    setEmployeeSearchTerm("");
    setSelectedEmployee(null);
    setShowEmployeeSuggestions(false);
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50"
      onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}
    >
      <div
        className="bg-white rounded-lg shadow-2xl max-w-4xl w-11/12 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="bg-main text-white px-6 py-4">
            <h2 className="text-xl font-semibold uppercase tracking-wide">Issue Supply</h2>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto py-6 px-6">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <div className="space-y-6">
              {/* Employee Selection */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Select Employee
                </label>
                <div className="relative">
                  <input
                    ref={(el) => setEmployeeInputRef(el)}
                    type="text"
                    value={employeeSearchTerm}
                    onChange={handleEmployeeChange}
                    onFocus={() => setShowEmployeeSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowEmployeeSuggestions(false), 200)}
                    className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                      errors.employeeID ? "border-red-500" : "border-gray-300"
                    }`}
                    placeholder="Search by ID, name, or position..."
                  />
                  
                  {employeeSearchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmployeeSearchTerm("");
                        setSelectedEmployee(null);
                        setFormData((prev) => ({ ...prev, employeeID: "" }));
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                    >
                      <FaTimes size={16} />
                    </button>
                  )}
                  
                  {showEmployeeSuggestions && employees.length > 0 && employeeInputRef && (
                    <div 
                      className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-[100] max-h-60 overflow-auto"
                      style={{
                        top: `${employeeInputRef.getBoundingClientRect().bottom + 4}px`,
                        left: `${employeeInputRef.getBoundingClientRect().left}px`,
                        width: `${employeeInputRef.getBoundingClientRect().width}px`,
                      }}
                    >
                      {employees
                        .filter((emp) => {
                          const searchLower = employeeSearchTerm.toLowerCase();
                          return (
                            emp.employeeID.toLowerCase().includes(searchLower) ||
                            emp.firstName.toLowerCase().includes(searchLower) ||
                            emp.lastName.toLowerCase().includes(searchLower) ||
                            emp.position.toLowerCase().includes(searchLower)
                          );
                        })
                        .map((emp) => (
                          <button
                            key={emp.employeeID}
                            type="button"
                            onMouseDown={() => selectEmployee(emp)}
                            className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer"
                          >
                            <div className="font-bold text-md text-main">{emp.firstName} {emp.lastName}</div>
                            <div className="text-xs text-gray-500 mt-1">{emp.position}</div>
                            <div className="text-xs text-gray-400">{emp.employeeID}</div>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                {errors.employeeID && (
                  <p className="text-red-500 text-xs mt-1">{errors.employeeID}</p>
                )}
              </div>

              {/* Supply Items */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Supply Items
                  </label>
                  <button
                    type="button"
                    onClick={addSupplyItem}
                    className="px-4 py-2 bg-red text-white rounded-lg text-sm font-medium hover:bg-redHover transition"
                  >
                    + Add Another Supply
                  </button>
                </div>

                {formData.supplyItems.map((item, index) => (
                  <div key={index} className="border border-gray-300 rounded-lg p-4 space-y-4 relative">
                    <div className="flex justify-between items-center">
                      <h3 className="font-semibold text-gray-700">Supply Item #{formData.supplyItems.length - index}</h3>
                      {formData.supplyItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSupplyItem(index)}
                          className="text-red-600 hover:text-red-800 text-sm font-medium"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Supply Selection */}
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-gray-700">Select Supply</label>
                        <div className="relative">
                          <input
                            ref={(el) => {
                              if (el && !item.inputRef) {
                                const newSupplyItems = [...formData.supplyItems];
                                newSupplyItems[index].inputRef = el;
                                setFormData((prev) => ({ ...prev, supplyItems: newSupplyItems }));
                              }
                            }}
                            type="text"
                            value={item.searchTerm}
                            onChange={(e) => handleSupplyChange(index, "searchTerm", e.target.value)}
                            onFocus={(e) => {
                              handleSupplyChange(index, "showSuggestions", true);
                              // Detect if dropdown should appear above or below
                              const rect = e.target.getBoundingClientRect();
                              const modalContent = e.target.closest('.overflow-y-auto');
                              const modalRect = modalContent?.getBoundingClientRect();
                              
                              if (modalRect) {
                                const spaceBelow = modalRect.bottom - rect.bottom;
                                const spaceAbove = rect.top - modalRect.top;
                                const dropdownHeight = 240; // max-h-60 = 240px
                                
                                if (spaceBelow < dropdownHeight && spaceAbove > spaceBelow && spaceAbove > 100) {
                                  handleSupplyChange(index, "dropdownPosition", "top");
                                } else {
                                  handleSupplyChange(index, "dropdownPosition", "bottom");
                                }
                              }
                            }}
                            onBlur={() => setTimeout(() => handleSupplyChange(index, "showSuggestions", false), 200)}
                            className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                              errors[`supplyItem_${index}`] ? "border-red-500" : "border-gray-300"
                            }`}
                            placeholder="Search by description or category..."
                          />
                          
                          {item.searchTerm && (
                            <button
                              type="button"
                              onClick={() => {
                                const newSupplyItems = [...formData.supplyItems];
                                newSupplyItems[index] = {
                                  supplyID: "",
                                  quantity: "",
                                  maxQuantity: 0,
                                  searchTerm: "",
                                  showSuggestions: false,
                                  dropdownPosition: "bottom",
                                  inputRef: newSupplyItems[index].inputRef,
                                };
                                setFormData((prev) => ({ ...prev, supplyItems: newSupplyItems }));
                              }}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                            >
                              <FaTimes size={16} />
                            </button>
                          )}
                          
                          {item.showSuggestions && supplies.length > 0 && (
                            <div 
                              className={`absolute bg-white border border-gray-200 rounded-lg shadow-lg z-[100] max-h-60 overflow-auto left-0 right-0 ${
                                item.dropdownPosition === "top" ? "bottom-full mb-1" : "top-full mt-1"
                              }`}
                            >
                              {supplies
                                .filter((supply) => {
                                  // Filter out supplies with 0 quantity
                                  if (supply.quantity <= 0) return false;
                                  
                                  // Filter out already selected supplies (compare as numbers)
                                  const alreadySelected = formData.supplyItems.some(
                                    (si, idx) => idx !== index && parseInt(si.supplyID) === supply.supplyID
                                  );
                                  if (alreadySelected) return false;
                                  
                                  const searchLower = item.searchTerm.toLowerCase();
                                  return (
                                    supply.supplyDescription.toLowerCase().includes(searchLower) ||
                                    supply.category.toLowerCase().includes(searchLower) ||
                                    supply.unit.toLowerCase().includes(searchLower)
                                  );
                                })
                                .map((supply) => (
                                  <button
                                    key={supply.supplyID}
                                    type="button"
                                    onMouseDown={() => handleSupplyChange(index, "supplyID", supply.supplyID)}
                                    className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer"
                                  >
                                    <div className="font-bold text-md text-main">{supply.supplyDescription}</div>
                                    <div className="text-xs text-gray-500 mt-1">{supply.category}</div>
                                    <div className="text-xs text-gray-400">Available: {supply.quantity} {supply.unit}</div>
                                  </button>
                                ))}
                              {supplies.filter((supply) => {
                                // Filter out supplies with 0 quantity
                                if (supply.quantity <= 0) return false;
                                
                                const alreadySelected = formData.supplyItems.some(
                                  (si, idx) => idx !== index && parseInt(si.supplyID) === supply.supplyID
                                );
                                if (alreadySelected) return false;
                                
                                const searchLower = item.searchTerm.toLowerCase();
                                return (
                                  supply.supplyDescription.toLowerCase().includes(searchLower) ||
                                  supply.category.toLowerCase().includes(searchLower) ||
                                  supply.unit.toLowerCase().includes(searchLower)
                                );
                              }).length === 0 && (
                                <div className="px-4 py-3 text-center text-gray-500 text-sm">
                                  {item.searchTerm ? 'No matching supplies found' : 'No available supplies'}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        {errors[`supplyItem_${index}`] && (
                          <p className="text-red-500 text-xs mt-1">{errors[`supplyItem_${index}`]}</p>
                        )}
                      </div>

                      {/* Quantity */}
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-gray-700">
                          Quantity {item.maxQuantity > 0 && `(Max: ${item.maxQuantity})`}
                        </label>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleSupplyChange(index, "quantity", e.target.value)}
                          onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                          min="0"
                          max={item.maxQuantity}
                          className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                            errors[`supplyItem_${index}_quantity`] ? "border-red-500" : "border-gray-300"
                          }`}
                          placeholder="Enter quantity"
                        />
                        {errors[`supplyItem_${index}_quantity`] && (
                          <p className="text-red-500 text-xs mt-1">{errors[`supplyItem_${index}_quantity`]}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer - Fixed at bottom */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-between gap-4 flex-shrink-0">
          <button
            onClick={handleCloseModal}
            disabled={isSubmitting}
            className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || isSubmitting}
            className="px-6 py-3 rounded-lg font-semibold uppercase tracking-wide transition cursor-pointer bg-red text-white hover:bg-redHover disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Generating Receipt...' : 'Issue Supplies'}
          </button>
        </div>
      </div>
    </div>
  );
}
