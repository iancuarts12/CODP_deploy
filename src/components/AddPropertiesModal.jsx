import React, { useState, useEffect } from "react";
import { handleInputWithoutEmoji } from '../utils/validation';
import { FaTimes } from 'react-icons/fa';
import { API_BASE } from '../api/apiClient';

const ICS_THRESHOLD = 50000;

export default function AddPropertiesModal({ isOpen, onClose, onSuccess, showToast, propertyToEdit = null, initialDocType = "PAR" }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [emojiError, setEmojiError] = useState("");
  const [employees, setEmployees] = useState([]);
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState("");
  const [selectedEmployeeData, setSelectedEmployeeData] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [existingFile, setExistingFile] = useState(null);
  const [fileMode, setFileMode] = useState('keep'); // 'keep' | 'overwrite' | 'upload'
  const [docType, setDocType] = useState(initialDocType); // Use initialDocType prop
  const [isGenerating, setIsGenerating] = useState(false);

  const isEditMode = !!propertyToEdit;

  const emptyForm = {
    propertyID: "", parNo: "", propertyName: "", description: "",
    status: "Serviceable", unit: "", unitCost: "", supplier: "",
    dateAcquired: new Date().toISOString().split("T")[0],
    serialNo: "", poNo: "", invoiceNo: "", estUsageLife: "", endUserID: "",
    // ICS-only
    inventoryItemNumber: "", quantity: "1",
  };

  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    if (isOpen) {
      fetchEmployees();
      if (propertyToEdit) {
        setFormData({
          propertyID: String(propertyToEdit.propertyID || ""),
          parNo: String(propertyToEdit.parNo || ""),
          propertyName: String(propertyToEdit.propertyName || ""),
          description: String(propertyToEdit.description || ""),
          status: propertyToEdit.status || "Serviceable",
          unit: String(propertyToEdit.unit || ""),
          unitCost: String(propertyToEdit.unitCost || ""),
          supplier: String(propertyToEdit.supplier || ""),
          dateAcquired: propertyToEdit.dateAcquired ? propertyToEdit.dateAcquired.split("T")[0] : new Date().toISOString().split("T")[0],
          serialNo: String(propertyToEdit.serialNo || ""),
          poNo: String(propertyToEdit.poNo || ""),
          invoiceNo: String(propertyToEdit.invoiceNo || ""),
          estUsageLife: String(propertyToEdit.estUsageLife || ""),
          endUserID: String(propertyToEdit.endUser || propertyToEdit.endUserID || ""),
          inventoryItemNumber: "",
          quantity: String(propertyToEdit.quantity || "1"),
        });
        setEmployeeSearchTerm(String(propertyToEdit.endUser || propertyToEdit.endUserID || ""));
        const filePath = propertyToEdit.fileUpload || propertyToEdit.filePath;
        if (filePath) {
          setExistingFile({ path: filePath, name: filePath.split('/').pop() });
        } else {
          setExistingFile(null);
        }
        const cost = parseFloat(propertyToEdit.unitCost);
        const qty = parseInt(propertyToEdit.quantity) || 1;
        setDocType(!isNaN(cost) && (cost * qty) < ICS_THRESHOLD ? "ICS" : "PAR");
      } else {
        const today = new Date().toISOString().split("T")[0];
        setFormData({ ...emptyForm, dateAcquired: today });
        setEmployeeSearchTerm("");
        setSelectedEmployeeData(null);
        setExistingFile(null);
        setDocType(initialDocType); // Use initialDocType from prop
        generatePropertyID(today);
      }
      setCurrentStep(1);
      setErrors({});
      setUploadedFile(null);
      setUploadedImages([]);
      setFilePreviewUrl(null);
      setFileMode(propertyToEdit ? 'keep' : 'generate');
    }
  }, [isOpen, propertyToEdit]);

  const generatePropertyID = async (dateAcquired) => {
    try {
      const res = await fetch(`${API_BASE}/properties/generate-id?dateAcquired=${encodeURIComponent(dateAcquired || formData.dateAcquired)}`);
      if (res.ok) {
        const data = await res.json();
        setFormData((prev) => ({ ...prev, propertyID: data.propertyID }));
      }
    } catch {
      const year = new Date().getFullYear();
      const rand = String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
      setFormData((prev) => ({ ...prev, propertyID: `PROP-${year}-${rand}` }));
    }
  };

  const fetchEmployees = async () => {
    try {
      const deptID = localStorage.getItem('departmentID') || '';
      const role = localStorage.getItem('userRole') || '';
      const res = await fetch(`${API_BASE}/employees?departmentID=${deptID}`, {
        headers: { 'x-user-role': role, 'x-department-id': deptID }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data.filter((e) => e.employeeStatus === "Active"));
      }
    } catch (err) { console.error("Error fetching employees:", err); }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Block emojis for text fields (not for status or dates)
    if (!['status', 'dateAcquired'].includes(name)) {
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
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    
    if (name === "dateAcquired") generatePropertyID(value);
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleStatusSelect = (status) => {
    setFormData((prev) => ({ ...prev, status }));
    if (errors.status) setErrors((prev) => ({ ...prev, status: null }));
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    const imageTypes = ['image/jpeg','image/png','image/gif'];
    if (files.length > 1) {
      if (!files.every(f => imageTypes.includes(f.type))) { alert("When uploading multiple files, all must be images."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      if (!['image/jpeg','image/png','image/gif','application/pdf'].includes(file.type)) { alert("Please upload only image or PDF files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(file));
    }
    if (errors.file) setErrors(prev => ({ ...prev, file: null }));
  };

  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;
    const imageTypes = ['image/jpeg','image/png','image/gif'];
    if (files.length > 1) {
      if (!files.every(f => imageTypes.includes(f.type))) { alert("When uploading multiple files, all must be images."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      if (!['image/jpeg','image/png','image/gif','application/pdf'].includes(file.type)) { alert("Please upload only image or PDF files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(file));
    }
    if (errors.file) setErrors(prev => ({ ...prev, file: null }));
  };

  const validateStep1 = () => {
    const e = {};
    if (!formData.unit?.trim()) e.unit = "Unit is required";
    if (!formData.unitCost || isNaN(parseFloat(formData.unitCost)) || parseFloat(formData.unitCost) <= 0) {
      e.unitCost = "Unit Cost must be a positive number";
    }
    if (!formData.estUsageLife || isNaN(parseInt(formData.estUsageLife)) || parseInt(formData.estUsageLife) <= 0)
      e.estUsageLife = "Est. Usage Life must be a positive number";
    if (!formData.endUserID?.trim()) e.endUserID = "End User is required";
    if (!formData.description?.trim()) e.description = "Description is required";

    if (docType === "PAR") {
      if (!formData.propertyName?.trim()) e.propertyName = "Property Name is required";
      if (!formData.parNo?.trim()) e.parNo = "PAR NO. is required";
      if (!formData.supplier?.trim()) e.supplier = "Supplier is required";
      if (!formData.dateAcquired) e.dateAcquired = "Date Acquired is required";
      if (!formData.poNo?.trim()) e.poNo = "P.O. NO. is required";
      if (!formData.invoiceNo?.trim()) e.invoiceNo = "Invoice No. is required";
      if (!formData.status) e.status = "Status is required";
      if (!formData.quantity || isNaN(parseInt(formData.quantity)) || parseInt(formData.quantity) <= 0)
        e.quantity = "Quantity must be a positive number";
    } else {
      if (!formData.propertyName?.trim()) e.propertyName = "Property Name is required";
      if (!formData.inventoryItemNumber?.trim()) e.inventoryItemNumber = "Inventory Item Number is required";
      if (!formData.quantity || isNaN(parseInt(formData.quantity)) || parseInt(formData.quantity) <= 0)
        e.quantity = "Quantity must be a positive number";
    }
    return e;
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      const newErrors = validateStep1();
      
      // Block progression if unit cost doesn't match document type
      const unitCost = parseFloat(formData.unitCost);
      const qty = parseInt(formData.quantity) || 1;
      const totalCost = unitCost * qty;
      if (!isNaN(unitCost)) {
        if (docType === "PAR" && totalCost < ICS_THRESHOLD) {
          newErrors.unitCost = `Cannot proceed: PAR requires a total cost (qty × unit cost) of ₱${ICS_THRESHOLD.toLocaleString()} or above.`;
        }
        if (docType === "ICS" && totalCost >= ICS_THRESHOLD) {
          newErrors.unitCost = `Cannot proceed: ICS requires a total cost (qty × unit cost) below ₱${ICS_THRESHOLD.toLocaleString()}.`;
        }
      }
      
      if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      // Validate: if upload mode selected, a file must be chosen
      if (fileMode === 'upload' && !uploadedFile && uploadedImages.length === 0) {
        setErrors({ file: 'Please select a file to upload, or choose a different option.' });
        return;
      }
      setCurrentStep(3);
    }
  };

  const handlePreviousStep = () => { if (currentStep > 1) setCurrentStep(currentStep - 1); };

  const handleSubmit = async () => {
    setIsGenerating(true);
    try {
      const actorUserID = localStorage.getItem('userID') || '';
      const form = new FormData();
      const normalizedUnitCost = Number.parseFloat(formData.unitCost);
      form.append('propertyID', formData.propertyID);
      form.append('parNo', formData.parNo);
      form.append('propertyName', formData.propertyName);
      form.append('description', formData.description);
      form.append('status', formData.status);
      form.append('unit', formData.unit);
      form.append('unitCost', Number.isFinite(normalizedUnitCost) ? normalizedUnitCost.toFixed(2) : formData.unitCost);
      form.append('supplier', formData.supplier);
      form.append('dateAcquired', formData.dateAcquired);
      form.append('serialNo', formData.serialNo);
      form.append('poNo', formData.poNo);
      form.append('invoiceNo', formData.invoiceNo);
      form.append('estUsageLife', formData.estUsageLife);
      form.append('endUserID', formData.endUserID);
      form.append('docType', docType);
      if (docType === "ICS") {
        form.append('inventoryItemNumber', formData.inventoryItemNumber);
        form.append('quantity', formData.quantity);
        form.append('descriptions', formData.description);
        form.append('estimatedUsefulLife', formData.estUsageLife);
      }
      if (docType === "PAR") {
        form.append('quantity', formData.quantity);
      }
      if (fileMode === 'overwrite') {
        form.append('overwriteFile', 'true');
      } else if (fileMode === 'generate') {
        form.append('generateFile', 'true');
      } else if (fileMode === 'upload') {
        if (uploadedImages.length > 0) {
          const imgForm = new FormData();
          uploadedImages.forEach(img => imgForm.append('images', img));
          const mergeRes = await fetch(`${API_BASE}/merge-images-to-pdf`, {
            method: 'POST',
            headers: { 'x-user-id': actorUserID },
            body: imgForm,
          });
          if (!mergeRes.ok) throw new Error('Failed to merge images into PDF');
          const { filePath } = await mergeRes.json();
          form.append('mergedFilePath', filePath);
        } else if (uploadedFile) form.append('file', uploadedFile);
      }
      // fileMode === 'keep': send nothing, server keeps existing file

      const url = isEditMode
        ? `${API_BASE}/properties/${propertyToEdit.propertyID}`
        : docType === 'ICS'
          ? `${API_BASE}/ics`
          : `${API_BASE}/properties`;
      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'x-user-id': actorUserID,
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        },
        body: form,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (showToast) {
        if (isEditMode) {
          showToast(`"${propertyToEdit.propertyName}" has been updated`);
        } else {
          const id = docType === 'ICS' ? data.icsID : data.propertyID;
          showToast(`${docType} added successfully. ID: ${id}`);
        }
      }
      onSuccess();
      handleCloseModal();
    } catch (err) {
      console.error('Submit error:', err);
      alert(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData(emptyForm);
    setErrors({});
    setUploadedFile(null);
    setUploadedImages([]);
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFilePreviewUrl(null);
    setFileMode(propertyToEdit ? 'keep' : 'generate');
    setSelectedEmployeeData(null);
    setEmployeeSearchTerm("");
    setDocType(initialDocType);
    onClose();
  };

  if (!isOpen) return null;

  const ic = (field) => `px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors[field] ? "border-red-500" : "border-gray-300"}`;

  const statusOptions = [
    { value: "Serviceable", label: "Serviceable", color: "bg-green text-greenDark" },
    { value: "For Repair", label: "For Repair", color: "bg-yellow text-yellowDark" },
    { value: "Unserviceable", label: "Unserviceable", color: "bg-orange text-orangeDark" },
  ];

  // Determine available status options based on current status in edit mode
  const getAvailableStatusOptions = () => {
    if (isEditMode && propertyToEdit) {
      const currentStatus = propertyToEdit.status;
      // If Unserviceable or Condemned, only show those two
      if (currentStatus === "Unserviceable" || currentStatus === "Condemned") {
        return [
          { value: "Unserviceable", label: "Unserviceable", color: "bg-orange text-orangeDark" },
          { value: "Condemned", label: "Condemned", color: "bg-red text-redDark" },
        ];
      }
    }
    // Otherwise show normal active statuses
    return statusOptions;
  };

  const availableStatusOptions = getAvailableStatusOptions();

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => !isGenerating && e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        {/* Step Indicator */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-16">
            {[
              `${isEditMode ? 'Edit' : 'Add'} ${docType} - Details`, 
              "File Upload", 
              "Review"
            ].map((label, i) => (
              <div key={label} className="w-full h-full">
                <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === i + 1 ? "text-white bg-mainTertiary" : "bg-main text-white"}`}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-6">

          {/* Step 1 */}
          {currentStep === 1 && (
            <div className="space-y-6">

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left */}
                <div className="space-y-6">

                  {/* PAR NO. — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">PAR NO.</label>
                      <input type="text" name="parNo" value={formData.parNo} onChange={handleChange}
                        className={ic('parNo')} placeholder="Enter PAR No." />
                      {errors.parNo && <p className="text-red-500 text-xs mt-1">{errors.parNo}</p>}
                    </div>
                  )}

                  {/* Quantity — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Quantity</label>
                      <input type="number" name="quantity" value={formData.quantity} onChange={handleChange}
                        onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                        className={ic('quantity')} placeholder="Enter quantity" min="1" />
                      {errors.quantity && <p className="text-red-500 text-xs mt-1">{errors.quantity}</p>}
                    </div>
                  )}

                  {/* Inventory Item Number — ICS only */}
                  {docType === "ICS" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Inventory Item Number</label>
                      <input type="text" name="inventoryItemNumber" value={formData.inventoryItemNumber} onChange={handleChange}
                        className={ic('inventoryItemNumber')} placeholder="Enter inventory item number" />
                      {errors.inventoryItemNumber && <p className="text-red-500 text-xs mt-1">{errors.inventoryItemNumber}</p>}
                    </div>
                  )}

                  {/* Property Name — both PAR and ICS */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Property Name</label>
                    <input type="text" name="propertyName" value={formData.propertyName} onChange={handleChange}
                      className={ic('propertyName')} placeholder="Enter property name" />
                    {errors.propertyName && <p className="text-red-500 text-xs mt-1">{errors.propertyName}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Description
                    </label>
                    <textarea name="description" value={formData.description} onChange={handleChange} rows={2}
                      className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 resize-none ${
                        errors.description ? "border-red-500" : "border-gray-300"
                      }`}
                      placeholder="Enter description" />
                    {errors.description && <p className="text-red-500 text-xs mt-1">{errors.description}</p>}
                  </div>

                  {/* Status — both PAR and ICS */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Status</label>
                    <div className="flex flex-wrap gap-2">
                      {availableStatusOptions.map((opt) => (
                        <button key={opt.value} type="button" onClick={() => handleStatusSelect(opt.value)}
                          className={`px-3 py-1.5 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${formData.status === opt.value ? `${opt.color} border-transparent` : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {errors.status && <p className="text-red-500 text-xs mt-1">{errors.status}</p>}
                  </div>

                  {/* P.O. NO. — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">P.O. NO.</label>
                      <input type="text" name="poNo" value={formData.poNo} onChange={handleChange}
                        className={ic('poNo')} placeholder="Enter P.O. No." />
                      {errors.poNo && <p className="text-red-500 text-xs mt-1">{errors.poNo}</p>}
                    </div>
                  )}

                  {/* Invoice No. — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Invoice No.</label>
                      <input type="text" name="invoiceNo" value={formData.invoiceNo} onChange={handleChange}
                        className={ic('invoiceNo')} placeholder="Enter Invoice No." />
                      {errors.invoiceNo && <p className="text-red-500 text-xs mt-1">{errors.invoiceNo}</p>}
                    </div>
                  )}
                </div>

                {/* Right */}
                <div className="space-y-6">

                  {/* End User — both types, shown at top of right column */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">End User</label>
                    <div className="relative">
                      <input type="text" name="employeeSearch" value={employeeSearchTerm}
                        onChange={(e) => { setEmployeeSearchTerm(e.target.value); setShowEmployeeSuggestions(true); if (errors.endUserID) setErrors((p) => ({ ...p, endUserID: null })); }}
                        onFocus={() => setShowEmployeeSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowEmployeeSuggestions(false), 200)}
                        className={`w-full pr-10 ${ic('endUserID')} ${isEditMode ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="Search by ID, name, or position..." disabled={isEditMode} />
                      
                      {employeeSearchTerm && !isEditMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setEmployeeSearchTerm("");
                            setSelectedEmployeeData(null);
                            setFormData((p) => ({ ...p, endUserID: "" }));
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                        >
                          <FaTimes size={16} />
                        </button>
                      )}
                      
                      {showEmployeeSuggestions && employees.length > 0 && !isEditMode && (
                        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-60 overflow-auto">
                          {employees.filter((emp) => {
                            const s = employeeSearchTerm.toLowerCase();
                            return emp.employeeID.toLowerCase().includes(s) || emp.firstName.toLowerCase().includes(s) || emp.lastName.toLowerCase().includes(s) || emp.position.toLowerCase().includes(s);
                          }).map((emp) => (
                            <button key={emp.employeeID} type="button"
                              onMouseDown={() => { const name = `${emp.firstName} ${emp.lastName}`.trim(); setFormData((p) => ({ ...p, endUserID: name })); setSelectedEmployeeData(emp); setEmployeeSearchTerm(name); setShowEmployeeSuggestions(false); }}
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

                  {/* Quantity — ICS only */}
                  {docType === "ICS" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Quantity</label>
                      <input type="number" name="quantity" value={formData.quantity} onChange={handleChange}
                        onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                        className={ic('quantity')} placeholder="Enter quantity" min="1" />
                      {errors.quantity && <p className="text-red-500 text-xs mt-1">{errors.quantity}</p>}
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Unit</label>
                    <input type="text" name="unit" value={formData.unit} onChange={handleChange}
                      className={ic('unit')} placeholder="e.g., pieces, set" />
                    {errors.unit && <p className="text-red-500 text-xs mt-1">{errors.unit}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Unit Cost (PHP)
                    </label>
                    <input type="number" name="unitCost" value={formData.unitCost} onChange={handleChange}
                      onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                      className={ic('unitCost')} placeholder="Enter unit cost" step="0.01" min="0" />
                    {errors.unitCost && <p className="text-red-500 text-xs mt-1">{errors.unitCost}</p>}
                  </div>

                  {/* Total Cost + PAR/ICS checker — both types */}
                  {formData.unitCost && formData.quantity && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Total Cost (PHP)</label>
                      <input type="text" readOnly
                        value={`PHP ${(parseFloat(formData.unitCost) * (parseInt(formData.quantity) || 1)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
                        className="px-4 py-3 border border-gray-200 rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed" />
                      {(() => {
                        const total = parseFloat(formData.unitCost) * (parseInt(formData.quantity) || 1);
                        const isPAR = total >= ICS_THRESHOLD;
                        const mismatch = (docType === "PAR" && !isPAR) || (docType === "ICS" && isPAR);
                        return (
                          <p className={`text-xs mt-1 font-medium ${mismatch ? 'text-red-500' : 'text-green-600'}`}>
                            {isPAR ? `PAR (≥ ₱${ICS_THRESHOLD.toLocaleString()})` : `ICS (< ₱${ICS_THRESHOLD.toLocaleString()})`}
                            {mismatch && ` — does not match selected doc type (${docType})`}
                          </p>
                        );
                      })()}
                    </div>
                  )}

                  {/* Supplier — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Supplier</label>
                      <input type="text" name="supplier" value={formData.supplier} onChange={handleChange}
                        className={ic('supplier')} placeholder="Enter supplier name" />
                      {errors.supplier && <p className="text-red-500 text-xs mt-1">{errors.supplier}</p>}
                    </div>
                  )}

                  {/* Date Acquired — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Date Acquired</label>
                      <input type="date" name="dateAcquired" value={formData.dateAcquired} onChange={handleChange}
                        max={new Date().toISOString().split("T")[0]}
                        className={ic('dateAcquired')} />
                      {errors.dateAcquired && <p className="text-red-500 text-xs mt-1">{errors.dateAcquired}</p>}
                    </div>
                  )}

                  {/* Serial No — PAR only */}
                  {docType === "PAR" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                        Serial No. <span className="text-gray-500 text-xs normal-case">(Optional)</span>
                      </label>
                      <textarea name="serialNo" value={formData.serialNo} onChange={handleChange} rows={2}
                        className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 resize-none"
                        placeholder="Enter serial number" />
                    </div>
                  )}
                </div>
              </div>



              {/* Est. Usage Life — both types */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Est. Usage Life (Years)</label>
                  <input type="number" name="estUsageLife" value={formData.estUsageLife} onChange={handleChange}
                    onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                    className={ic('estUsageLife')} placeholder="Enter years" min="1" />
                  {errors.estUsageLife && <p className="text-red-500 text-xs mt-1">{errors.estUsageLife}</p>}
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handleCloseModal}
                  disabled={isGenerating}
                  className={`px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide ${isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100 cursor-pointer'}`}>
                  Cancel
                </button>
                <button type="button" onClick={handleNextStep}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide hover:bg-redHover cursor-pointer">
                  Next Step
                </button>
              </div>
            </div>
          )}

          {/* Step 2 - File Upload */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Upload {docType} Documentation
                </label>

                {/* File mode choices — edit mode gets 3 options, new mode gets 2 */}
                <div className="flex gap-3 mb-2">
                  {(isEditMode ? [
                    { value: 'keep',      label: 'Keep Current File' },
                    { value: 'overwrite', label: 'Re-generate PDF' },
                    { value: 'upload',    label: 'Upload New File' },
                  ] : [
                    { value: 'generate', label: `Generate ${docType} PDF` },
                    { value: 'upload',   label: 'Upload File' },
                  ]).map(opt => (
                    <button key={opt.value} type="button"
                      onClick={() => { setFileMode(opt.value); setUploadedFile(null); setUploadedImages([]); setFilePreviewUrl(null); setErrors(prev => ({ ...prev, file: null })); }}
                      className={`flex-1 py-2 px-3 rounded-lg border-2 text-xs font-semibold uppercase tracking-wide transition cursor-pointer ${fileMode === opt.value ? 'border-red bg-red text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-red'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Generate mode info — new entries only */}
                {!isEditMode && fileMode === 'generate' && (
                  <div className="bg-green-50 rounded-lg p-4 border border-green-200 flex items-center gap-3">
                    <svg className="w-8 h-8 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-green-900">A {docType} PDF will be automatically generated from the details you entered.</p>
                      <p className="text-xs text-green-700 mt-1">No file upload needed — click Next Step to continue.</p>
                    </div>
                  </div>
                )}

                {/* Upload area */}
                {fileMode === 'upload' && (
                  <div onDragOver={handleDragOver} onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-lg p-12 text-center transition ${errors.file ? "border-red-500 bg-red-50" : "border-gray-300 hover:border-red hover:bg-gray-50"}`}>
                    <input type="file" id="fileUpload" accept="image/*,.pdf" onChange={handleFileUpload} multiple className="hidden" />
                    <label htmlFor="fileUpload" className="cursor-pointer flex flex-col items-center gap-4">
                      <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      <div>
                        <p className="text-lg font-semibold text-gray-700">
                          {uploadedImages.length > 0
                            ? `${uploadedImages.length} image(s) selected — will merge to PDF`
                            : uploadedFile ? uploadedFile.name
                            : "Click to upload or drag and drop"}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">Images or PDF — select multiple images to auto-merge into PDF</p>
                      </div>
                    </label>
                  </div>
                )}

                {errors.file && <p className="text-red-500 text-xs mt-1">{errors.file}</p>}

                {/* Keep mode info */}
                {isEditMode && fileMode === 'keep' && existingFile && (
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 flex items-center gap-3">
                    <svg className="w-8 h-8 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{existingFile.name}</p>
                      <p className="text-xs text-gray-500">Current file will be kept unchanged</p>
                    </div>
                  </div>
                )}

                {/* Overwrite mode info */}
                {isEditMode && fileMode === 'overwrite' && (
                  <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                    <p className="text-sm font-medium text-yellow-800">A new {docType} PDF will be auto-generated from the updated form data and replace the current file.</p>
                  </div>
                )}
              </div>

              {uploadedImages.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm font-semibold text-gray-900 mb-2">Images to merge ({uploadedImages.length}):</p>
                  <div className="flex flex-wrap gap-2">
                    {uploadedImages.map((img, i) => (
                      <div key={i} className="flex items-center gap-2 bg-white border border-gray-200 rounded px-3 py-1">
                        <span className="text-xs text-gray-700">{img.name}</span>
                        <button type="button" onClick={() => setUploadedImages(prev => prev.filter((_, idx) => idx !== i))}
                          className="text-red-400 hover:text-red-600 text-xs">✕</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {uploadedFile && fileMode === 'upload' && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm font-semibold text-gray-900 mb-2">New File:</p>
                  <div className="flex items-center gap-3">
                    <svg className="w-8 h-8 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{uploadedFile.name}</p>
                      <p className="text-xs text-gray-500">{(uploadedFile.size / 1024).toFixed(2)} KB</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handlePreviousStep}
                  disabled={isGenerating}
                  className={`px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide ${isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100 cursor-pointer'}`}>
                  Previous Step
                </button>
                <button type="button" onClick={handleNextStep}
                  disabled={isGenerating}
                  className={`px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide ${isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-redHover cursor-pointer'}`}>
                  Next Step
                </button>
              </div>
            </div>
          )}

          {/* Step 3 - Review */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* File Preview */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Documentation Preview</label>
                  <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50 min-h-64 flex items-center justify-center">
                    {uploadedFile ? (
                      filePreviewUrl && uploadedFile.type.startsWith('image/') ? (
                        <img src={filePreviewUrl} alt="Preview" className="w-full h-64 object-contain rounded" />
                      ) : filePreviewUrl && uploadedFile.type === 'application/pdf' ? (
                        <iframe title="PDF Preview" src={filePreviewUrl} className="w-full h-96" />
                      ) : (
                        <div className="text-center">
                          <svg className="w-20 h-20 text-red-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                          </svg>
                          <p className="text-gray-700 font-medium">{uploadedFile.name}</p>
                        </div>
                      )
                    ) : existingFile && isEditMode ? (
                      <div className="text-center">
                        <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                        </svg>
                        <p className="text-gray-700 font-medium">{existingFile.name}</p>
                        <p className="text-xs text-gray-400 mt-1">Keeping existing file</p>
                      </div>
                    ) : (
                      <div className="text-center text-gray-500">
                        <svg className="w-16 h-16 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p className="text-sm">{docType} PDF will be auto-generated</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Summary */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    {docType} Details
                  </label>
                  <div className="bg-gray-50 rounded-lg p-6 space-y-3 max-h-96 overflow-y-auto">
                    {[
                      docType === "PAR" ? { label: "PAR NO.", value: formData.parNo } : { label: "Inventory Item No.", value: formData.inventoryItemNumber },
                      { label: "Property Name", value: formData.propertyName },
                      { label: "Status", value: formData.status },
                      { label: "Description", value: formData.description },
                      docType === "ICS" ? { label: "Quantity", value: formData.quantity } : { label: "Quantity", value: formData.quantity },
                      { label: "Unit", value: formData.unit },
                      { label: "Unit Cost", value: formData.unitCost ? `PHP ${parseFloat(formData.unitCost).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : "" },
                      docType === "PAR" ? { label: "Supplier", value: formData.supplier } : null,
                      docType === "PAR" ? { label: "Date Acquired", value: formData.dateAcquired } : null,
                      docType === "PAR" ? { label: "P.O. No.", value: formData.poNo } : null,
                      docType === "PAR" ? { label: "Invoice No.", value: formData.invoiceNo } : null,
                      { label: "Est. Usage Life", value: formData.estUsageLife ? `${formData.estUsageLife} year(s)` : "" },
                      { label: "End User", value: formData.endUserID },
                    ].filter(Boolean).map(({ label, value }) => (
                      <div key={label} className="border-b border-gray-200 pb-2 last:border-b-0 last:pb-0">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">{label}</p>
                        {label === "Status" ? (
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${statusOptions.find(s => s.value === value)?.color || "bg-gray-200 text-gray-800"}`}>
                            {value}
                          </span>
                        ) : (
                          <p className="text-sm text-gray-900">{value || <span className="text-gray-400 italic">—</span>}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handlePreviousStep}
                  disabled={isGenerating}
                  className={`px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide ${isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100 cursor-pointer'}`}>
                  Previous Step
                </button>
                <button type="button" onClick={handleSubmit}
                  disabled={isGenerating}
                  className={`px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide ${isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-redHover cursor-pointer'}`}>
                  {isGenerating ? 'Generating...' : 'Submit'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
