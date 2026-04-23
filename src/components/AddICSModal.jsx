import React, { useState, useEffect } from "react";
import { API_BASE } from '../api/apiClient';

export default function AddICSModal({ isOpen, onClose, onSuccess, showToast }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);

  const emptyForm = {
    propertyName: "",
    status: "Serviceable",
    quantity: "",
    unit: "",
    unitCost: "",
    descriptions: "",
    inventoryItemNumber: "",
    estimatedUsefulLife: "",
  };

  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    if (isOpen) {
      setFormData(emptyForm);
      setErrors({});
      setCurrentStep(1);
      setUploadedFile(null);
      setUploadedImages([]);
      setFilePreviewUrl(null);
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    const imageTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (files.length > 1) {
      if (!files.every(f => imageTypes.includes(f.type))) { alert("When uploading multiple files, all must be images."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      const valid = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
      if (!valid.includes(file.type)) { alert("Please upload only image or PDF files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleDragOver = (e) => e.preventDefault();

  const handleDrop = (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;
    const imageTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (files.length > 1) {
      if (!files.every(f => imageTypes.includes(f.type))) { alert("When uploading multiple files, all must be images."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      const valid = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
      if (!valid.includes(file.type)) { alert("Please upload only image or PDF files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(URL.createObjectURL(file));
    }
  };

  const validateStep1 = () => {
    const e = {};
    if (!formData.quantity || isNaN(parseInt(formData.quantity)) || parseInt(formData.quantity) <= 0)
      e.quantity = "Quantity must be a positive number";
    if (!formData.unit.trim()) e.unit = "Unit is required";
    if (!formData.unitCost || isNaN(parseFloat(formData.unitCost)) || parseFloat(formData.unitCost) <= 0)
      e.unitCost = "Unit Cost must be a positive number";
    if (!formData.descriptions.trim()) e.descriptions = "Description is required";
    if (!formData.inventoryItemNumber.trim()) e.inventoryItemNumber = "Inventory Item Number is required";
    if (!formData.estimatedUsefulLife || isNaN(parseInt(formData.estimatedUsefulLife)) || parseInt(formData.estimatedUsefulLife) <= 0)
      e.estimatedUsefulLife = "Estimated Useful Life must be a positive number";
    return e;
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      const newErrors = validateStep1();
      if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async () => {
    try {
      const form = new FormData();
      form.append('propertyName', formData.propertyName);
      form.append('status', formData.status);
      form.append('quantity', formData.quantity);
      form.append('unit', formData.unit);
      form.append('unitCost', parseFloat(formData.unitCost).toFixed(2));
      form.append('descriptions', formData.descriptions);
      form.append('inventoryItemNumber', formData.inventoryItemNumber);
      form.append('estimatedUsefulLife', formData.estimatedUsefulLife);
      if (uploadedImages.length > 0) {
        const imgForm = new FormData();
        uploadedImages.forEach(img => imgForm.append('images', img));
        const mergeRes = await fetch(`${API_BASE}/merge-images-to-pdf`, {
          method: 'POST',
          headers: { 'x-user-id': localStorage.getItem('userID') || '' },
          body: imgForm,
        });
        if (!mergeRes.ok) throw new Error('Failed to merge images into PDF');
        const { filePath } = await mergeRes.json();
        form.append('mergedFilePath', filePath);
      } else if (uploadedFile) form.append('file', uploadedFile);

      const res = await fetch(`${API_BASE}/ics`, {
        method: 'POST',
        headers: {
          'x-user-id': localStorage.getItem('userID') || '',
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        },
        body: form,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (showToast) showToast('ICS record added successfully');
      onSuccess();
      handleCloseModal();
    } catch (err) {
      console.error('ICS submit error:', err);
      alert(err.message);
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
    onClose();
  };

  if (!isOpen) return null;

  const inputClass = (field) =>
    `px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors[field] ? "border-red-500" : "border-gray-300"}`;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        {/* Step Indicator */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-16">
            {["ICS Details", "File Upload", "Review"].map((label, i) => (
              <div key={label} className="w-full h-full">
                <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                  currentStep === i + 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-6 px-6">

          {/* Step 1 - ICS Details */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Left */}
                <div className="space-y-6">
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Property Name</label>
                    <input type="text" name="propertyName" value={formData.propertyName} onChange={handleChange}
                      className={inputClass('propertyName')} placeholder="Enter property name" />
                    {errors.propertyName && <p className="text-red-500 text-xs mt-1">{errors.propertyName}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Status</label>
                    <div className="flex flex-wrap gap-2">
                      {["Serviceable","For Repair","Unserviceable","Condemned"].map((s) => (
                        <button key={s} type="button" onClick={() => setFormData(p => ({ ...p, status: s }))}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium uppercase tracking-wide border-2 cursor-pointer transition ${
                            formData.status === s
                              ? s === 'Serviceable' ? 'bg-green text-greenDark border-transparent'
                                : s === 'Unserviceable' ? 'bg-orange text-orangeDark border-transparent'
                                : s === 'For Repair' ? 'bg-yellow text-yellowDark border-transparent'
                                : 'bg-red text-redDark border-transparent'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                          }`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Quantity</label>
                    <input type="number" name="quantity" value={formData.quantity} onChange={handleChange}
                      onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                      className={inputClass('quantity')} placeholder="Enter quantity" min="1" />
                    {errors.quantity && <p className="text-red-500 text-xs mt-1">{errors.quantity}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Unit</label>
                    <input type="text" name="unit" value={formData.unit} onChange={handleChange}
                      className={inputClass('unit')} placeholder="e.g., piece, set" />
                    {errors.unit && <p className="text-red-500 text-xs mt-1">{errors.unit}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Unit Cost (PHP)</label>
                    <input type="number" name="unitCost" value={formData.unitCost} onChange={handleChange}
                      onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                      className={inputClass('unitCost')} placeholder="Enter unit cost" step="0.01" min="0" />
                    {errors.unitCost && <p className="text-red-500 text-xs mt-1">{errors.unitCost}</p>}
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Total Cost (PHP)</label>
                    <input type="text" readOnly
                      value={formData.quantity && formData.unitCost ? `PHP ${(parseFloat(formData.unitCost) * parseInt(formData.quantity)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : "—"}
                      className="px-4 py-3 border border-gray-200 rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed" />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Description</label>
                    <textarea name="descriptions" value={formData.descriptions} onChange={handleChange} rows={4}
                      className={`${inputClass('descriptions')} resize-none`} placeholder="Enter description" />
                    {errors.descriptions && <p className="text-red-500 text-xs mt-1">{errors.descriptions}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Inventory Item Number</label>
                    <input type="text" name="inventoryItemNumber" value={formData.inventoryItemNumber} onChange={handleChange}
                      className={inputClass('inventoryItemNumber')} placeholder="Enter inventory item number" />
                    {errors.inventoryItemNumber && <p className="text-red-500 text-xs mt-1">{errors.inventoryItemNumber}</p>}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Estimated Useful Life (Years)</label>
                    <input type="number" name="estimatedUsefulLife" value={formData.estimatedUsefulLife} onChange={handleChange}
                      onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
                      className={inputClass('estimatedUsefulLife')} placeholder="Enter years" min="1" />
                    {errors.estimatedUsefulLife && <p className="text-red-500 text-xs mt-1">{errors.estimatedUsefulLife}</p>}
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handleCloseModal}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide hover:bg-gray-100 cursor-pointer">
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
                  Upload ICS Documentation
                </label>
                <div onDragOver={handleDragOver} onDrop={handleDrop}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-red hover:bg-gray-50 transition">
                  <input type="file" id="icsFileUpload" accept="image/*,.pdf" onChange={handleFileUpload} multiple className="hidden" />
                  <label htmlFor="icsFileUpload" className="cursor-pointer flex flex-col items-center gap-4">
                    <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <div>
                      <p className="text-lg font-semibold text-gray-700">
                        {uploadedImages.length > 0
                          ? `${uploadedImages.length} image(s) selected — will merge to PDF`
                          : uploadedFile ? uploadedFile.name
                          : "Click to upload or drag and drop"}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">Images or PDF — select multiple images to auto-merge into PDF. Leave empty to auto-generate</p>
                    </div>
                  </label>
                </div>
              </div>

              {uploadedImages.length > 0 ? (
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
              ) : uploadedFile && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm font-semibold text-gray-900 mb-2">Selected File:</p>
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
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide hover:bg-gray-100 cursor-pointer">
                  Previous Step
                </button>
                <button type="button" onClick={handleNextStep}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide hover:bg-redHover cursor-pointer">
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
                    {uploadedImages.length > 0 ? (
                      <div className="w-full">
                        <p className="text-sm font-semibold text-gray-700 mb-2">{uploadedImages.length} image(s) — will be merged to PDF</p>
                        <img src={filePreviewUrl} alt="Preview" className="w-full max-h-64 object-contain rounded" />
                      </div>
                    ) : uploadedFile ? (
                      filePreviewUrl && uploadedFile.type.startsWith('image/') ? (
                        <img src={filePreviewUrl} alt="ICS Preview" className="w-full h-64 object-contain rounded" />
                      ) : filePreviewUrl && uploadedFile.type === 'application/pdf' ? (
                        <iframe title="ICS PDF Preview" src={filePreviewUrl} className="w-full h-96" />
                      ) : (
                        <div className="text-center">
                          <svg className="w-20 h-20 text-red-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                          </svg>
                          <p className="text-gray-700 font-medium">{uploadedFile.name}</p>
                        </div>
                      )
                    ) : (
                      <div className="text-center text-gray-500">
                        <svg className="w-16 h-16 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p className="text-sm">ICS PDF will be auto-generated</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* ICS Details Summary */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">ICS Details</label>
                  <div className="bg-gray-50 rounded-lg p-6 space-y-4 max-h-96 overflow-y-auto">
                    {[
                      { label: "Property Name", value: formData.propertyName },
                      { label: "Status", value: formData.status },
                      { label: "Quantity", value: formData.quantity },
                      { label: "Unit", value: formData.unit },
                      { label: "Unit Cost", value: formData.unitCost ? `PHP ${parseFloat(formData.unitCost).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : "" },
                      { label: "Total Cost", value: formData.quantity && formData.unitCost ? `PHP ${(parseFloat(formData.unitCost) * parseInt(formData.quantity)).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : "" },
                      { label: "Description", value: formData.descriptions },
                      { label: "Inventory Item Number", value: formData.inventoryItemNumber },
                      { label: "Estimated Useful Life", value: formData.estimatedUsefulLife ? `${formData.estimatedUsefulLife} year(s)` : "" },
                    ].map(({ label, value }) => (
                      <div key={label} className="border-b border-gray-200 pb-3 last:border-b-0 last:pb-0">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</p>
                        <p className="text-sm text-gray-900">{value || <span className="text-gray-400 italic">—</span>}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-4">
                <button type="button" onClick={handlePreviousStep}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide hover:bg-gray-100 cursor-pointer">
                  Previous Step
                </button>
                <button type="button" onClick={handleSubmit}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide hover:bg-redHover cursor-pointer">
                  Submit
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
