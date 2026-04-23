import React, { useState, useEffect } from "react";
import { handleInputWithoutEmoji } from '../utils/validation';
import { FaTimes } from 'react-icons/fa';
import { API_BASE } from '../api/apiClient';

export default function AddDocumentModal({ isOpen, onClose, onSuccess, documentToEdit = null, showToast }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [emojiError, setEmojiError] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]); // multiple images
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [existingFile, setExistingFile] = useState(null);
  const [fileMode, setFileMode] = useState('upload'); // 'keep' | 'overwrite' | 'upload'
  const [employees, setEmployees] = useState([]);
  const [showReceivedBySuggestions, setShowReceivedBySuggestions] = useState(false);
  const [referenceCodeMode, setReferenceCodeMode] = useState('auto'); // 'auto' or 'existing'
  const [existingReferenceCodes, setExistingReferenceCodes] = useState([]);
  const [showReferenceCodeDropdown, setShowReferenceCodeDropdown] = useState(false);
  const [previewReferenceCode, setPreviewReferenceCode] = useState('');
  const isEditMode = !!documentToEdit;

  const [formData, setFormData] = useState({
    referenCode: "",
    docType: "",
    docTypeOther: "",
    subjects: "",
    docDescription: "",
    nameSender: "",
    receivedByName: "",
    docStatus: "Ongoing",
    datePassed: new Date().toISOString().split("T")[0],
    dateReceived: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    if (isOpen) {
      if (documentToEdit) {
        // Populate form with document data for editing
        // Helper function to convert date to local YYYY-MM-DD format
        const toLocalDateString = (dateStr) => {
          if (!dateStr) return new Date().toISOString().split("T")[0];
          const date = new Date(dateStr);
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };

        // Normalize docType to match dropdown values (case-insensitive)
        const normalizeDocType = (type) => {
          if (!type) return "";
          const typeLower = type.toLowerCase();
          // Check if it matches any of our predefined types
          const predefinedTypes = ["endorsement", "memorandum", "letters", "disposition", "propertydocument", "other"];
          const matchedType = predefinedTypes.find(t => t === typeLower || t === typeLower.replace(/\s+/g, ''));
          
          if (matchedType) {
            // Return the camelCase version for propertyDocument
            if (matchedType === "propertydocument") return "propertyDocument";
            return matchedType;
          }
          // If it doesn't match any predefined type, treat it as "other"
          return "other";
        };

        const normalizedDocType = normalizeDocType(documentToEdit.docType);
        const isOtherType = normalizedDocType === "other" && documentToEdit.docType && 
                           !["endorsement", "memorandum", "letters", "disposition", "propertyDocument", "other"].includes(documentToEdit.docType.toLowerCase());

        setFormData({
          referenCode: documentToEdit.referenCode || "",
          docType: normalizedDocType,
          docTypeOther: isOtherType ? documentToEdit.docType : "",
          subjects: documentToEdit.subjects || "",
          docDescription: documentToEdit.docDescription || "",
          nameSender: documentToEdit.nameSender || "",
          receivedByName: documentToEdit.receivedByName || "",
          docStatus: documentToEdit.docStatus || "Ongoing",
          datePassed: toLocalDateString(documentToEdit.datePassed),
          dateReceived: toLocalDateString(documentToEdit.dateReceived),
        });
        setCurrentStep(1);

        // Set existing file info and preview when editing
        const filePath = documentToEdit.filePath || documentToEdit.fileUpload;
        const fileName = filePath?.split('/').pop() || 'Document file';
        setExistingFile({
          path: filePath,
          name: fileName
        });

        // Set preview URL if it's a PDF or image
        if (filePath && (filePath.toLowerCase().endsWith('.pdf') || filePath.toLowerCase().endsWith('.png') || filePath.toLowerCase().endsWith('.jpg') || filePath.toLowerCase().endsWith('.jpeg'))) {
          // Serve the file through the server
          const previewUrl = `${API_BASE}${filePath.startsWith('/') ? filePath : '/' + filePath}`;
          setFilePreviewUrl(previewUrl);
        } else {
          setFilePreviewUrl(null);
        }
      } else {
        // Reset form for new document
        setFormData({
          referenCode: "",
          docType: "",
          docTypeOther: "",
          subjects: "",
          docDescription: "",
          nameSender: "",
          receivedByName: "",
          docStatus: "Ongoing",
          datePassed: new Date().toISOString().split("T")[0],
          dateReceived: new Date().toISOString().split("T")[0],
        });
        setCurrentStep(1);
        setExistingFile(null);
        setFilePreviewUrl(null);
        setReferenceCodeMode('auto'); // Reset to auto-generate for new documents
      }
      setErrors({});
      setUploadedFile(null);
      setUploadedImages([]);
      setFileMode(documentToEdit ? 'keep' : 'upload');
      setShowReceivedBySuggestions(false);
      setShowReferenceCodeDropdown(false);
    }
  }, [isOpen, documentToEdit]);

  useEffect(() => {
    if (isOpen) {
      const userDepartmentID = localStorage.getItem('departmentID') || '';
      const userRole = localStorage.getItem('userRole') || '';
      
      console.log('AddDocumentModal - Fetching data with:', { userRole, userDepartmentID });
      
      // Fetch employees filtered by department
      fetch(`${API_BASE}/employees?departmentID=${userDepartmentID}`, {
        headers: {
          'x-user-role': userRole,
          'x-department-id': userDepartmentID,
        }
      })
        .then((res) => res.ok ? res.json() : [])
        .then((data) => {
          console.log('Fetched employees:', data.length);
          setEmployees(data.filter((e) => e.employeeStatus === "Active"));
        })
        .catch(() => setEmployees([]));

      // Fetch existing reference codes for dropdown (only when needed)
      if (referenceCodeMode === 'existing') {
        console.log('Fetching reference codes with headers:', { userRole, userDepartmentID });
        fetch(`${API_BASE}/documents/reference-codes`, {
          headers: {
            'x-user-role': userRole,
            'x-department-id': userDepartmentID,
          }
        })
          .then((res) => res.ok ? res.json() : [])
          .then((data) => {
            console.log('Fetched reference codes:', data.length, data);
            setExistingReferenceCodes(data.filter(r => r.referenCode));
          })
          .catch((err) => {
            console.error('Error fetching reference codes:', err);
            setExistingReferenceCodes([]);
          });
      }
    }
  }, [isOpen, referenceCodeMode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Block emojis for text fields
    if (name !== 'docType' && name !== 'docStatus') {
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
    
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
    
    // Regenerate preview reference code when docType or docTypeOther changes
    if (name === 'docType' || name === 'docTypeOther') {
      if (referenceCodeMode === 'auto') {
        const docTypeForCode = name === 'docType' && value === 'other' 
          ? formData.docTypeOther 
          : (name === 'docTypeOther' ? value : value);
        
        if (docTypeForCode && docTypeForCode !== 'other') {
          setPreviewReferenceCode(generateReferenceCode(docTypeForCode));
        } else {
          setPreviewReferenceCode('');
        }
      }
    }
  };

  // Function to generate reference code (same logic as server)
  const generateReferenceCode = (docType) => {
    const typeUpper = docType.toUpperCase();
    let prefix = '';

    // Extract first 4 letters from document type
    const letters = typeUpper.replace(/[^A-Z]/g, '');
    if (letters.length >= 4) {
      prefix = letters.substring(0, 4);
    } else {
      // If less than 4 letters, pad with first letters repeated
      prefix = letters.padEnd(4, letters[0] || 'X');
    }

    // Generate 6 random characters (letters and numbers)
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }

    return `${prefix}-${suffix}`;
  };

  const handleStatusSelect = (status) => {
    setFormData((prev) => ({ ...prev, docStatus: status }));
    if (errors.docStatus) {
      setErrors((prev) => ({ ...prev, docStatus: null }));
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    const imageTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const allImages = files.every(f => imageTypes.includes(f.type));

    if (files.length > 1) {
      // Multiple files — must all be images
      if (!allImages) { alert("When uploading multiple files, all must be images (PNG/JPEG)."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/png', 'image/jpeg'];
      if (!validTypes.includes(file.type)) { alert("Please upload only PDF, DOCX, PNG, or JPEG files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      setFilePreviewUrl(file.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? URL.createObjectURL(file) : null);
    }
    if (errors.file) setErrors((prev) => ({ ...prev, file: null }));
  };

  const handleDragOver = (e) => { e.preventDefault(); };

  const handleDrop = (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;

    const imageTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const allImages = files.every(f => imageTypes.includes(f.type));

    if (files.length > 1) {
      if (!allImages) { alert("When uploading multiple files, all must be images (PNG/JPEG)."); return; }
      setUploadedImages(files);
      setUploadedFile(null);
      setFilePreviewUrl(URL.createObjectURL(files[0]));
    } else {
      const file = files[0];
      const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/png', 'image/jpeg'];
      if (!validTypes.includes(file.type)) { alert("Please upload only PDF, DOCX, PNG, or JPEG files"); return; }
      setUploadedFile(file);
      setUploadedImages([]);
      setFilePreviewUrl(file.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? URL.createObjectURL(file) : null);
    }
    if (errors.file) setErrors((prev) => ({ ...prev, file: null }));
  };

  const validateStep1 = () => {
    const newErrors = {};

    if (!formData.docType) {
      newErrors.docType = "Document type is required";
    }
    if (formData.docType === "other" && !formData.docTypeOther.trim()) {
      newErrors.docTypeOther = "Please specify the document type";
    }
    if (!formData.subjects.trim()) {
      newErrors.subjects = "Subject is required";
    }
    if (!formData.nameSender.trim()) {
      newErrors.nameSender = "Sender name is required";
    }
    if (!formData.receivedByName?.trim()) {
      newErrors.receivedByName = "Please enter who received the document";
    } else {
      // Validate that the received by name matches an employee from the dropdown
      const receivedByName = formData.receivedByName.trim();
      const matchingEmployee = employees.find(emp => 
        `${emp.firstName} ${emp.lastName}`.toLowerCase() === receivedByName.toLowerCase()
      );
      
      if (!matchingEmployee) {
        newErrors.receivedByName = "Please select a valid employee from the dropdown";
      }
    }
    
    // Validate reference code if using existing mode
    if (!isEditMode && referenceCodeMode === 'existing') {
      if (!formData.referenCode?.trim()) {
        newErrors.referenCode = "Please select a reference code from the dropdown";
      } else {
        // Validate that the reference code exists in the dropdown
        const matchingRefCode = existingReferenceCodes.find(ref => 
          ref.referenCode === formData.referenCode.trim()
        );
        
        if (!matchingRefCode) {
          newErrors.referenCode = "Please select a valid reference code from the dropdown";
        }
      }
    }
    
    if (!formData.docStatus) {
      newErrors.docStatus = "Status is required";
    }
    if (!formData.datePassed) {
      newErrors.datePassed = "Document Date is required";
    }
    if (!formData.dateReceived) {
      newErrors.dateReceived = "Date received is required";
    }
    
    // Validate that document date is not later than date received
    if (formData.datePassed && formData.dateReceived) {
      const docDate = new Date(formData.datePassed);
      const receivedDate = new Date(formData.dateReceived);
      
      if (docDate > receivedDate) {
        newErrors.datePassed = "Document date cannot be later than date received";
        newErrors.dateReceived = "Date received cannot be earlier than document date";
      }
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
      
      // Generate preview reference code when moving to step 2 (if auto mode and not edit mode)
      if (!isEditMode && referenceCodeMode === 'auto') {
        const docTypeForCode = formData.docType === 'other' ? formData.docTypeOther : formData.docType;
        if (docTypeForCode) {
          setPreviewReferenceCode(generateReferenceCode(docTypeForCode));
        }
      }
      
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

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    try {
      const form = new FormData();

      // Use docTypeOther if docType is "other", otherwise use docType
      const finalDocType = formData.docType === "other" ? formData.docTypeOther : formData.docType;
      form.append('docType', finalDocType);
      form.append('subjects', formData.subjects);
      form.append('docDescription', formData.docDescription);
      form.append('nameSender', formData.nameSender);
      form.append('receivedByName', formData.receivedByName?.trim() || "");
      form.append('docStatus', formData.docStatus);
      form.append('datePassed', formData.datePassed);
      form.append('dateReceived', formData.dateReceived);

      console.log('[AddDocumentModal] ===== FORM SUBMISSION DEBUG =====');
      console.log('[AddDocumentModal] formData.receivedByName:', formData.receivedByName);
      console.log('[AddDocumentModal] Trimmed value:', formData.receivedByName?.trim());
      console.log('[AddDocumentModal] All form data:', {
        docType: finalDocType,
        subjects: formData.subjects,
        nameSender: formData.nameSender,
        receivedByName: formData.receivedByName,
        docStatus: formData.docStatus
      });
      console.log('[AddDocumentModal] ===== END DEBUG =====');

      // Handle reference code based on mode (only for new documents)
      if (!isEditMode) {
        if (referenceCodeMode === 'existing' && formData.referenCode) {
          form.append('referenCode', formData.referenCode);
        }
        // If auto mode, don't append referenCode - server will auto-generate
      }

      const actorUserID = localStorage.getItem('userID') || '';

      // File handling based on mode
      if (fileMode === 'upload') {
        if (uploadedImages.length > 0) {
          // Merge multiple images into PDF first
          const imgForm = new FormData();
          uploadedImages.forEach(img => imgForm.append('images', img));
          const mergeRes = await fetch(`${API_BASE}/merge-images-to-pdf?dest=documents`, {
            method: 'POST',
            headers: { 'x-user-id': actorUserID },
            body: imgForm,
          });
          if (!mergeRes.ok) throw new Error('Failed to merge images into PDF');
          const { filePath } = await mergeRes.json();
          form.append('mergedFilePath', filePath);
        } else if (uploadedFile) {
          form.append('file', uploadedFile);
        }
      }
      // fileMode === 'keep': send nothing, server keeps existing file

      const url = isEditMode
        ? `${API_BASE}/documents/${documentToEdit.docID}`
        : `${API_BASE}/documents`;

      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method: method,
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
          // Show message about linked documents if any were synced
          if (data.linkedUpdatedCount > 0) {
            showToast(`"${documentToEdit.subjects}" updated. Also synced ${data.linkedUpdatedCount} linked document(s).`);
          } else {
            showToast(`"${documentToEdit.subjects}" has been updated`);
          }
        } else {
          // Show message about linked documents if any were synced when adding
          if (data.linkedUpdatedCount > 0) {
            showToast(`Document added. Document ID: ${data.docID}. Also synced ${data.linkedUpdatedCount} linked document(s).`);
          } else {
            showToast(`Document added successfully. Document ID: ${data.docID}`);
          }
        }
      }
      onSuccess();
      handleCloseModal();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      referenCode: "",
      docType: "",
      docTypeOther: "",
      subjects: "",
      docDescription: "",
      nameSender: "",
      receivedByName: "",
      docStatus: "Ongoing",
      datePassed: new Date().toISOString().split("T")[0],
      dateReceived: new Date().toISOString().split("T")[0],
    });
    setErrors({});
    setUploadedFile(null);
    setUploadedImages([]);
    setFilePreviewUrl(null);
    setExistingFile(null);
    setFileMode('upload');
    onClose();
  };

  if (!isOpen) return null;

  const statusOptions = [
    { value: "Ongoing", label: "Ongoing", color: "bg-yellow text-yellowDark" },
    { value: "Completed", label: "Completed", color: "bg-green text-greenDark" },
    { value: "For Archival", label: "For Archival", color: "bg-orange text-orangeDark" },
  ];

  // Determine available status options based on current status in edit mode
  const getAvailableStatusOptions = () => {
    if (isEditMode && documentToEdit) {
      const currentStatus = documentToEdit.docStatus;
      // If For Archival, show Ongoing, Completed, For Archival, and Archived
      if (currentStatus === "For Archival") {
        return [
          { value: "Ongoing", label: "Ongoing", color: "bg-yellow text-yellowDark" },
          { value: "Completed", label: "Completed", color: "bg-green text-greenDark" },
          { value: "For Archival", label: "For Archival", color: "bg-orange text-orangeDark" },
          { value: "Archived", label: "Archived", color: "bg-red text-redDark" },
        ];
      }
      // If Archived, only show For Archival and Archived
      if (currentStatus === "Archived") {
        return [
          { value: "For Archival", label: "For Archival", color: "bg-orange text-orangeDark" },
          { value: "Archived", label: "Archived", color: "bg-red text-redDark" },
        ];
      }
    }
    // Otherwise show normal active statuses
    return statusOptions;
  };

  const availableStatusOptions = getAvailableStatusOptions();

  const documentTypes = [
    { value: "endorsement", label: "Endorsement" },
    { value: "memorandum", label: "Memorandum" },
    { value: "letters", label: "Letters" },
    { value: "disposition", label: "Disposition" },
    { value: "propertyDocument", label: "Property Document" },
    { value: "other", label: "Other" },
  ];

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
      <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-11/12 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        {/* Step Indicator - Fixed at top */}
        <div className="border-b border-gray-200 flex-shrink-0 rounded-t-lg overflow-hidden">
          <div className="flex items-center justify-between h-16">
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}>
                Document Details
              </p>
            </div>
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}>
                File Upload
              </p>
            </div>
            <div className="w-full h-full">
              <p className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${currentStep === 3 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}>
                Review
              </p>
            </div>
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
          
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Side */}
                <div className="space-y-6">
                  {/* Reference Code Option - Only show for new documents */}
                  {!isEditMode && (
                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                        Reference Code
                      </label>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="referenceCodeMode"
                              value="auto"
                              checked={referenceCodeMode === 'auto'}
                              onChange={(e) => {
                                setReferenceCodeMode(e.target.value);
                                setFormData(prev => ({ ...prev, referenCode: "" }));
                              }}
                              className="w-4 h-4 text-red-600 border-gray-300 focus:ring-red-500"
                            />
                            <span className="text-sm text-gray-700">Auto Generate</span>
                          </label>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="referenceCodeMode"
                              value="existing"
                              checked={referenceCodeMode === 'existing'}
                              onChange={(e) => setReferenceCodeMode(e.target.value)}
                              className="w-4 h-4 text-red-600 border-gray-300 focus:ring-red-500"
                            />
                            <span className="text-sm text-gray-700">Use Existing Reference Code</span>
                          </label>
                        </div>
                        {referenceCodeMode === 'existing' && (
                          <div className="ml-6 relative">
                            <input
                              type="text"
                              name="referenCode"
                              value={formData.referenCode}
                              onChange={handleChange}
                              onFocus={() => setShowReferenceCodeDropdown(true)}
                              onBlur={() => setTimeout(() => setShowReferenceCodeDropdown(false), 200)}
                              className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                                errors.referenCode ? "border-red-500" : "border-gray-300"
                              }`}
                              placeholder="Type to search or select from dropdown"
                            />
                            {errors.referenCode && (
                              <p className="text-red-500 text-xs mt-1">{errors.referenCode}</p>
                            )}
                            {showReferenceCodeDropdown && existingReferenceCodes.length > 0 && (
                              <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-48 overflow-auto">
                                <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase bg-gray-50 border-b">
                                  Existing Reference Codes
                                </div>
                                {existingReferenceCodes
                                  .filter((ref) => {
                                    const q = formData.referenCode.toLowerCase().trim();
                                    if (!q) return true;
                                    return ref.referenCode?.toLowerCase().includes(q) || 
                                           ref.subjects?.toLowerCase().includes(q);
                                  })
                                  .map((ref, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        // Helper function to convert date to local YYYY-MM-DD format
                                        const toLocalDateString = (dateStr) => {
                                          if (!dateStr) return new Date().toISOString().split("T")[0];
                                          const date = new Date(dateStr);
                                          const year = date.getFullYear();
                                          const month = String(date.getMonth() + 1).padStart(2, '0');
                                          const day = String(date.getDate()).padStart(2, '0');
                                          return `${year}-${month}-${day}`;
                                        };
                                        
                                        // Auto-fill form with existing document data (excluding sender name and received by)
                                        setFormData((prev) => ({
                                          ...prev,
                                          referenCode: ref.referenCode,
                                          docType: ref.docType || prev.docType,
                                          subjects: ref.subjects || prev.subjects,
                                          docDescription: ref.docDescription || prev.docDescription,
                                          docStatus: ref.docStatus || prev.docStatus,
                                          datePassed: ref.datePassed ? toLocalDateString(ref.datePassed) : prev.datePassed,
                                          dateReceived: ref.dateReceived ? toLocalDateString(ref.dateReceived) : prev.dateReceived,
                                        }));
                                        setShowReferenceCodeDropdown(false);
                                        if (errors.referenCode) {
                                          setErrors((prev) => ({ ...prev, referenCode: null }));
                                        }
                                      }}
                                      className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 text-sm"
                                    >
                                      <div className="flex flex-col">
                                        <span className="font-medium text-gray-900">{ref.subjects || 'No subject'}</span>
                                        <span className="text-xs text-gray-500">{ref.referenCode}</span>
                                        {ref.documentCount > 1 && (
                                          <span className="text-xs text-blue-600 mt-1">
                                            {ref.documentCount} documents with this reference
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Document Type */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Document Type
                    </label>
                    <select
                      name="docType"
                      value={formData.docType}
                      onChange={handleChange}
                      className={`px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 appearance-none bg-white ${errors.docType ? "border-red-500" : "border-gray-300"
                        }`}
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                        backgroundPosition: 'right 0.5rem center',
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '1.5em 1.5em',
                      }}
                      required
                    >
                      <option value="">Select document type</option>
                      {documentTypes.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                    {errors.docType && (
                      <p className="text-red-500 text-xs mt-1">{errors.docType}</p>
                    )}
                  </div>

                  {/* Other Document Type Text Field */}
                  {formData.docType === "other" && (
                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                        Specify Document Type
                      </label>
                      <input
                        type="text"
                        name="docTypeOther"
                        value={formData.docTypeOther}
                        onChange={handleChange}
                        placeholder="Enter document type"
                        className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                          errors.docTypeOther ? "border-red-500" : "border-gray-300"
                        }`}
                        required
                      />
                      {errors.docTypeOther && (
                        <p className="text-red-500 text-xs mt-1">{errors.docTypeOther}</p>
                      )}
                    </div>
                  )}

                  {/* Subject */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Subject
                    </label>
                    <input
                      type="text"
                      name="subjects"
                      value={formData.subjects}
                      onChange={handleChange}
                      className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.subjects ? "border-red-500" : "border-gray-300"
                        }`}
                      placeholder="Enter subject"
                      required
                    />
                    {errors.subjects && (
                      <p className="text-red-500 text-xs mt-1">{errors.subjects}</p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Description <span className="text-gray-500 text-xs normal-case">(Optional)</span>
                    </label>
                    <textarea
                      name="docDescription"
                      value={formData.docDescription}
                      onChange={handleChange}
                      rows={4}
                      className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 resize-none"
                      placeholder="Enter description"
                    />
                  </div>
                </div>

                {/* Right Side */}
                <div className="space-y-6">
                  {/* Sender Name */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Sender Name
                    </label>
                    <input
                      type="text"
                      name="nameSender"
                      value={formData.nameSender}
                      onChange={handleChange}
                      className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.nameSender ? "border-red-500" : "border-gray-300"
                        }`}
                      placeholder="Enter sender name"
                      required
                    />
                    {errors.nameSender && (
                      <p className="text-red-500 text-xs mt-1">{errors.nameSender}</p>
                    )}
                  </div>

                  {/* Received By - type any name or pick from employee suggestions */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Received By
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="receivedByName"
                        value={formData.receivedByName}
                        onChange={(e) => {
                          handleChange(e);
                          setShowReceivedBySuggestions(true);
                          if (errors.receivedByName) setErrors((prev) => ({ ...prev, receivedByName: null }));
                        }}
                        onFocus={() => setShowReceivedBySuggestions(true)}
                        onBlur={() => setTimeout(() => setShowReceivedBySuggestions(false), 200)}
                        className={`w-full px-4 py-3 pr-10 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.receivedByName ? "border-red-500" : "border-gray-300"
                          }`}
                        placeholder="Type name or select from employees..."
                      />
                      
                      {formData.receivedByName && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, receivedByName: "" }));
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                        >
                          <FaTimes size={16} />
                        </button>
                      )}
                      
                      {showReceivedBySuggestions && employees.length > 0 && (
                        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-48 overflow-auto">
                          {employees
                            .filter((emp) => {
                              const q = formData.receivedByName.toLowerCase().trim();
                              if (!q) return true;
                              return (
                                emp.employeeID?.toLowerCase().includes(q) ||
                                emp.firstName?.toLowerCase().includes(q) ||
                                emp.lastName?.toLowerCase().includes(q) ||
                                `${emp.firstName || ""} ${emp.lastName || ""}`.toLowerCase().includes(q) ||
                                `${emp.lastName || ""} ${emp.firstName || ""}`.toLowerCase().includes(q)
                              );
                            })
                            .map((emp) => (
                              <button
                                key={emp.employeeID}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setFormData((prev) => ({ ...prev, receivedByName: `${emp.firstName} ${emp.lastName}` }));
                                  setShowReceivedBySuggestions(false);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 text-sm"
                              >
                                <span className="font-medium">{emp.firstName} {emp.lastName}</span>
                                <span className="text-gray-500 ml-2 text-xs">({emp.employeeID})</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                    {errors.receivedByName && (
                      <p className="text-red-500 text-xs mt-1">{errors.receivedByName}</p>
                    )}
                  </div>

                  {/* Status */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Status
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {availableStatusOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => handleStatusSelect(option.value)}
                          className={`px-3 py-1.5 rounded-full font-medium text-xs uppercase tracking-wide transition border-2 cursor-pointer ${formData.docStatus === option.value
                              ? `${option.color} border-transparent`
                              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                            }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    {errors.docStatus && (
                      <p className="text-red-500 text-xs mt-1">{errors.docStatus}</p>
                    )}
                  </div>

                  {/* Document Date */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Document Date
                    </label>
                    <input
                      type="date"
                      name="datePassed"
                      value={formData.datePassed}
                      onChange={handleChange}
                      max={new Date().toISOString().split("T")[0]}
                      className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.datePassed ? "border-red-500" : "border-gray-300"
                        }`}
                      required
                    />
                    {errors.datePassed && (
                      <p className="text-red-500 text-xs mt-1">{errors.datePassed}</p>
                    )}
                  </div>

                  {/* Date Received */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                      Date Received
                    </label>
                    <input
                      type="date"
                      name="dateReceived"
                      value={formData.dateReceived}
                      onChange={handleChange}
                      max={new Date().toISOString().split("T")[0]}
                      className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.dateReceived ? "border-red-500" : "border-gray-300"
                        }`}
                      required
                    />
                    {errors.dateReceived && (
                      <p className="text-red-500 text-xs mt-1">{errors.dateReceived}</p>
                    )}
                  </div>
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
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Upload Document File
                </label>

                {/* Three choices — only in edit mode */}
                {isEditMode && (
                  <div className="flex gap-3 mb-2">
                    {[
                      { value: 'keep', label: 'Keep Current File' },
                      { value: 'upload', label: 'Upload New File' },
                    ].map(opt => (
                      <button key={opt.value} type="button"
                        onClick={() => { setFileMode(opt.value); setUploadedFile(null); setUploadedImages([]); setFilePreviewUrl(null); setErrors(prev => ({ ...prev, file: null })); }}
                        className={`flex-1 py-2 px-3 rounded-lg border-2 text-xs font-semibold uppercase tracking-wide transition cursor-pointer ${fileMode === opt.value ? 'border-red bg-red text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-red'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Upload area */}
                {(fileMode === 'upload' || !isEditMode) && (
                  <div onDragOver={handleDragOver} onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-lg p-12 text-center transition ${errors.file ? "border-red-500 bg-red-50" : "border-gray-300 hover:border-red hover:bg-gray-50"}`}>
                    <input type="file" id="fileUpload" accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={handleFileUpload} multiple className="hidden" />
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
                        <p className="text-sm text-gray-500 mt-1">PDF, DOCX, PNG, or JPEG — select multiple images to auto-merge into PDF</p>
                      </div>
                    </label>
                  </div>
                )}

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

                {errors.file && <p className="text-red-500 text-xs mt-1">{errors.file}</p>}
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
              ) : uploadedFile && fileMode === 'upload' ? (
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
              ) : null}

              {/* Form Actions */}
              <div className="flex justify-between gap-3 pt-4">
                <button
                  type="button"
                  onClick={handlePreviousStep}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                >
                  Previous Step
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

          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Half - File Preview */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Document Preview
                  </label>
                  <div className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50 min-h-[400px] flex items-center justify-center">
                    {uploadedImages.length > 0 ? (
                      <div className="w-full">
                        <p className="text-sm font-semibold text-gray-700 mb-2">{uploadedImages.length} image(s) — will be merged to PDF</p>
                        <img src={filePreviewUrl} alt="Preview" className="max-w-full max-h-[400px] rounded object-contain" />
                      </div>
                    ) : filePreviewUrl && (uploadedFile?.type?.startsWith('image/') || (!uploadedFile && existingFile && /\.(png|jpe?g)$/i.test(existingFile.name))) ? (
                      <img
                        src={filePreviewUrl}
                        alt="Document Preview"
                        className="max-w-full max-h-[400px] rounded object-contain"
                      />
                    ) : filePreviewUrl ? (
                      <iframe
                        src={filePreviewUrl}
                        className="w-full h-[400px] rounded"
                        title="Document Preview"
                      />
                    ) : uploadedFile?.name.endsWith('.docx') ? (
                      <div className="text-center">
                        <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                        </svg>
                        <p className="text-gray-700 font-medium">{uploadedFile.name}</p>
                        <p className="text-sm text-gray-500 mt-2">DOCX preview not available</p>
                        <p className="text-xs text-gray-400 mt-1">File will be uploaded successfully</p>
                      </div>
                    ) : existingFile && !uploadedFile && uploadedImages.length === 0 && existingFile.name.toLowerCase().endsWith('.docx') ? (
                      <div className="text-center">
                        <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                        </svg>
                        <p className="text-gray-700 font-medium">{existingFile.name}</p>
                        <p className="text-sm text-gray-500 mt-2">DOCX preview not available</p>
                        <p className="text-xs text-gray-400 mt-1">Current document file</p>
                      </div>
                    ) : existingFile && !uploadedFile && uploadedImages.length === 0 ? (
                      <div className="text-center">
                        <svg className="w-20 h-20 text-blue-500 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                        </svg>
                        <p className="text-gray-700 font-medium">{existingFile.name}</p>
                        <p className="text-sm text-gray-500 mt-2">Current document file</p>
                        <p className="text-xs text-gray-400 mt-1">Keeping existing file</p>
                      </div>
                    ) : (
                      <p className="text-gray-500">No file uploaded</p>
                    )}
                  </div>
                </div>

                {/* Right Half - Document Details */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Document Details
                  </label>
                  <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Document Type</p>
                      <p className="text-base font-medium text-gray-900">
                        {formData.docType === "other" 
                          ? formData.docTypeOther 
                          : documentTypes.find(t => t.value === formData.docType)?.label || formData.docType}
                      </p>
                    </div>

                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Subject</p>
                      <p className="text-base font-medium text-gray-900">{formData.subjects}</p>
                    </div>

                    {formData.docDescription && (
                      <div className="border-b border-gray-200 pb-3">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</p>
                        <p className="text-base font-medium text-gray-900">{formData.docDescription}</p>
                      </div>
                    )}

                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Sender Name</p>
                      <p className="text-base font-medium text-gray-900">{formData.nameSender}</p>
                    </div>

                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Received By</p>
                      <p className="text-base font-medium text-gray-900">{formData.receivedByName || "—"}</p>
                    </div>

                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${statusOptions.find(s => s.value === formData.docStatus)?.color || "bg-gray-200 text-gray-800"
                        }`}>
                        {formData.docStatus}
                      </span>
                    </div>

                    <div className="border-b border-gray-200 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Document Date</p>
                      <p className="text-base font-medium text-gray-900">
                        {new Date(formData.datePassed).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Date Received</p>
                      <p className="text-base font-medium text-gray-900">
                        {new Date(formData.dateReceived).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-between gap-3 pt-4">
                <button
                  type="button"
                  onClick={handlePreviousStep}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                >
                  Previous Step
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
                >
                  {isEditMode ? "Update Document" : "Add Document"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
