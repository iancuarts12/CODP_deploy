import { useState, useEffect } from "react";
import { FaTimes } from 'react-icons/fa';

export default function TransferICSModal({ isOpen, onClose, onSuccess, showToast, icsRecord }) {
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState("");
  const [selectedEmployeeData, setSelectedEmployeeData] = useState(null);
  const [employeeInputRef, setEmployeeInputRef] = useState(null);

  const [formData, setFormData] = useState({
    transferDate: new Date().toISOString().split("T")[0],
    endUserID: "",
  });

  useEffect(() => {
    if (isOpen) {
      fetchEmployees();
      setFormData({ transferDate: new Date().toISOString().split("T")[0], endUserID: "" });
      setEmployeeSearchTerm("");
      setSelectedEmployeeData(null);
      setErrors({});
    }
  }, [isOpen, icsRecord]);

  const fetchEmployees = async () => {
    try {
      const deptID = localStorage.getItem("departmentID") || "";
      const role = localStorage.getItem("userRole") || "";
      const res = await fetch(`${API_BASE}/employees?departmentID=${deptID}`, {
        headers: { "x-user-role": role, "x-department-id": deptID },
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data.filter((e) => e.employeeStatus === "Active"));
      }
    } catch (err) { console.error(err); }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const validateForm = () => {
    const e = {};
    if (!formData.transferDate) e.transferDate = "Transfer date is required";
    if (!formData.endUserID) e.endUserID = "New end user is required";
    return e;
  };

  const handleSubmit = async () => {
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/ics/${icsRecord.id}/transfer`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": localStorage.getItem("userID") || "",
        },
        body: JSON.stringify({
          receiverName: formData.endUserID,
          transferDate: formData.transferDate,
          currentEndUser: icsRecord?.endUser || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (showToast) showToast(`"${icsRecord.propertyName}" has been transferred to ${formData.endUserID}`);
      onSuccess();
      handleCloseModal();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setFormData({ transferDate: new Date().toISOString().split("T")[0], endUserID: "" });
    setErrors({});
    setSelectedEmployeeData(null);
    setEmployeeSearchTerm("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => e.target === e.currentTarget && !isSubmitting && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="bg-mainTertiary text-white p-4">
            <h2 className="text-xl font-semibold uppercase tracking-wide">Transfer ICS</h2>
            {icsRecord && (
              <p className="text-sm mt-1 opacity-90">
                {icsRecord.propertyName || icsRecord.descriptions} ({icsRecord.inventoryItemNumber})
              </p>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-6 px-6">
          <div className="space-y-6">

            {/* Transfer Date */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Transfer Date</label>
              <input
                type="date"
                name="transferDate"
                value={formData.transferDate}
                onChange={handleChange}
                className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.transferDate ? "border-red-500" : "border-gray-300"}`}
              />
              {errors.transferDate && <p className="text-red-500 text-xs mt-1">{errors.transferDate}</p>}
            </div>

            {/* New End User */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">New End User</label>
              <div className="relative">
                <input
                  ref={(el) => setEmployeeInputRef(el)}
                  type="text"
                  value={employeeSearchTerm}
                  onChange={(e) => {
                    setEmployeeSearchTerm(e.target.value);
                    setShowEmployeeSuggestions(true);
                    setSelectedEmployeeData(null);
                    setFormData((prev) => ({ ...prev, endUserID: "" }));
                    if (errors.endUserID) setErrors((prev) => ({ ...prev, endUserID: null }));
                  }}
                  onFocus={() => setShowEmployeeSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowEmployeeSuggestions(false), 200)}
                  className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.endUserID ? "border-red-500" : "border-gray-300"}`}
                  placeholder="Search by ID, name, or position..."
                />
                
                {employeeSearchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeSearchTerm("");
                      setSelectedEmployeeData(null);
                      setFormData((prev) => ({ ...prev, endUserID: "" }));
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
                        // Exclude current end user
                        const currentUser = icsRecord?.endUser || "";
                        const empFullName = `${emp.firstName} ${emp.lastName}`.trim();
                        if (currentUser && empFullName.toLowerCase() === currentUser.toLowerCase()) return false;
                        const s = employeeSearchTerm.toLowerCase();
                        return emp.employeeID.toLowerCase().includes(s) ||
                          emp.firstName.toLowerCase().includes(s) ||
                          emp.lastName.toLowerCase().includes(s) ||
                          emp.position.toLowerCase().includes(s);
                      })
                      .slice(0, 10)
                      .map((emp) => (
                        <button key={emp.employeeID} type="button"
                          onMouseDown={() => {
                            const fullName = `${emp.firstName} ${emp.lastName}`.trim();
                            setFormData((prev) => ({ ...prev, endUserID: fullName }));
                            setSelectedEmployeeData(emp);
                            setEmployeeSearchTerm(fullName);
                            setShowEmployeeSuggestions(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition cursor-pointer">
                          <div className="font-bold text-md text-main">{emp.firstName} {emp.lastName}</div>
                          <div className="text-xs text-gray-500 mt-1">{emp.position}</div>
                          <div className="text-xs text-gray-400">{emp.employeeID}</div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
              {errors.endUserID && <p className="text-red-500 text-xs mt-1">{errors.endUserID}</p>}
            </div>

            {/* Current ICS Info */}
            {icsRecord && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Current ICS Details</p>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Current End User:</span>
                    <span className="text-sm font-medium text-gray-900">{icsRecord.endUser || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Property Name:</span>
                    <span className="text-sm font-medium text-gray-900">{icsRecord.propertyName || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Inventory Item No.:</span>
                    <span className="text-sm font-medium text-gray-900">{icsRecord.inventoryItemNumber || "—"}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-6 flex justify-between gap-3">
          <button type="button" onClick={handleCloseModal} disabled={isSubmitting}
            className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            Cancel
          </button>
          <button type="button" onClick={handleSubmit} disabled={isSubmitting}
            className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed">
            {isSubmitting ? "Generating new file..." : "Transfer ICS"}
          </button>
        </div>
      </div>
    </div>
  );
}
