import React, { useState, useEffect } from "react";
import SideNav from "../../components/SideNav";
import DateTimeDisplay from "../../components/DateTimeDisplay";
import Profile from "../../components/Profile";
import SearchSection from "../../components/SearchSection";
import Table from "../../components/Table";
import Toast from "../../components/Toast";
import { HiMenu } from "react-icons/hi";
import { MdEdit, MdCheck, MdClose } from "react-icons/md";
import { FaPlus } from "react-icons/fa";
import { API_BASE } from '../../api/apiClient';

export default function Departments() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [filterValues, setFilterValues] = useState({});
  const [statusFilter, setStatusFilter] = useState("All");
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editDepartment, setEditDepartment] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  
  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    isDanger: false,
  });

  // Toast notification state
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
  });

  // Pagination state for mobile cards
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Fetch departments from API
  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/departments`);
      if (!response.ok) {
        throw new Error('Failed to fetch departments');
      }
      const data = await response.json();
      setDepartments(data);
      setError(null);
    } catch (err) {
      console.error('Error fetching departments:', err);
      setError(null);
      setDepartments([]);
    } finally {
      setLoading(false);
    }
  };

  // Edit department handler
  const handleEditDepartment = (dept) => {
    setEditDepartment(dept);
    setIsEditModalOpen(true);
  };

  // Toggle department active status
  const handleToggleDepartment = (dept) => {
    const newStatus = dept.isActive === 1 ? 0 : 1;
    const action = dept.isActive === 1 ? "deactivate" : "activate";
    const actionPast = dept.isActive === 1 ? "deactivated" : "activated";

    setConfirmModal({
      isOpen: true,
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} Department`,
      message: `Are you sure you want to ${action} "${dept.departmentName}"? ${dept.isActive === 1 ? 'All employees in this department will also be deactivated.' : 'All employees in this department will also be activated.'}`,
      confirmText: action.charAt(0).toUpperCase() + action.slice(1),
      cancelText: 'Cancel',
      isDanger: dept.isActive === 1,
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_BASE}/departments/${dept.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'x-user-id': localStorage.getItem('userID'),
              'x-user-role': localStorage.getItem('userRole'),
              'x-department-id': localStorage.getItem('departmentID'),
            },
            body: JSON.stringify({
              ...dept,
              isActive: newStatus,
            }),
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || `Failed to ${action} department`);
          }

          // Refresh the departments list
          fetchDepartments();

          setToast({
            isVisible: true,
            message: result.message || `"${dept.departmentName}" has been ${actionPast}`,
          });
        } catch (err) {
          console.error(`Error ${action}ing department:`, err);
          setToast({
            isVisible: true,
            message: `Error: ${err.message}`,
          });
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const filters = [
    {
      key: "isActive",
      label: "Status",
      options: [
        { value: "1", label: "Active" },
        { value: "0", label: "Inactive" },
      ],
    },
  ];

  const handleFilterChange = (key, value) => {
    setFilterValues((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Table columns configuration
  const columns = [
    {
      key: "departmentCode",
      label: "Department Code",
      className: "text-sm text-gray-900 font-medium",
    },
    {
      key: "departmentName",
      label: "Department Name",
      className: "text-sm text-gray-900 font-semibold",
    },
    {
      key: "description",
      label: "Description",
      className: "text-sm text-gray-600",
      render: (value) => value || 'N/A',
    },
    {
      key: "isActive",
      label: "Status",
      className: "text-sm",
      render: (value) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
            value === 1
              ? "bg-green text-greenDark"
              : "bg-redLight text-redDark"
          }`}
        >
          {value === 1 ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: "Created At",
      className: "text-sm text-gray-900",
      render: (value) => (
        value ? new Date(value).toLocaleDateString() : "N/A"
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-sm",
      render: (_, row) => (
        <div className="flex gap-3">
          <button
            onClick={() => handleEditDepartment(row)}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
            title="Edit"
          >
            <MdEdit size={20} />
          </button>

          <button
            onClick={() => handleToggleDepartment(row)}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer p-1"
            title={row.isActive === 1 ? "Deactivate" : "Activate"}
          >
            {row.isActive === 1 ? <MdClose size={22} /> : <MdCheck size={22} />}
          </button>
        </div>
      ),
    },
  ];

  // Filter departments based on search and status
  const filteredDepartments = departments.filter(dept => {
    const searchLower = searchValue.toLowerCase();
    const matchesSearch = (
      dept.departmentCode.toLowerCase().includes(searchLower) ||
      dept.departmentName.toLowerCase().includes(searchLower) ||
      (dept.description && dept.description.toLowerCase().includes(searchLower))
    );

    // Status filter
    if (statusFilter !== "All") {
      const statusValue = statusFilter === "Active" ? 1 : 0;
      return matchesSearch && dept.isActive === statusValue;
    }

    // isActive filter from filterValues
    if (filterValues.isActive) {
      return matchesSearch && dept.isActive === parseInt(filterValues.isActive);
    }

    return matchesSearch;
  });

  // Pagination logic for mobile cards
  const totalPages = Math.ceil(filteredDepartments.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedDepartments = filteredDepartments.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, filterValues, statusFilter]);

  // Get department info from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';
  const userRole = localStorage.getItem('userRole');

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Side Navigation */}
      <SideNav isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full lg:ml-64">
        {/* Mobile Header with Hamburger, Title, and Profile */}
        <div className="lg:hidden mb-4 flex items-center justify-between">
          <button
            onClick={toggleMenu}
            className="text-main hover:bg-gray-200 rounded-lg p-2 transition"
            aria-label="Open menu"
          >
            <HiMenu className="text-3xl" />
          </button>
          <div className="flex flex-col items-center">
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">{departmentName} ({departmentCode})</p>
            )}
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">DEPARTMENTS</p>
          </div>
          <Profile />
        </div>

        {/* Desktop Header Row */}
        <div className="hidden lg:flex flex-row justify-between items-center mb-6">
          <div className="w-64 shrink-0">
            <DateTimeDisplay />
          </div>
          <div className="flex flex-col items-center">
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{departmentName} ({departmentCode})</p>
            )}
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">DEPARTMENTS</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search department code, name, description..."
          filters={filters}
          filterValues={filterValues}
          onFilterChange={handleFilterChange}
          onResetFilters={() => {
            setSearchValue("");
            setFilterValues({});
            setStatusFilter("All");
            setResetKey((k) => k + 1);
          }}
        />

        {/* Desktop Table Component */}
        <div className="hidden md:block">
          <Table
            data={filteredDepartments}
            columns={columns}
            loading={loading}
            error={error}
            itemsPerPage={10}
            statusOptions={["All", "Active", "Inactive"]}
            statusField="isActive"
            statusMapping={{ "Active": 1, "Inactive": 0 }}
            currentStatusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            emptyMessage="No departments found"
            rowKeyField="id"
            additionalFilters={filterValues}
            visibleColumns={visibleColumns}
            resetKey={resetKey}
          />
        </div>

        {/* Mobile Card View with Pagination */}
        <div className="md:hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red"></div>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              No departments found
            </div>
          ) : (
            <>
              {/* Cards */}
              <div className="space-y-3">
                {paginatedDepartments.map((dept) => (
                  <div
                    key={dept.id}
                    className="bg-white rounded-lg shadow-sm border border-gray-200"
                  >
                    <div className="p-4">
                      {/* Header Row */}
                      <div className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                        <div>
                          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                            {dept.departmentCode}
                          </div>
                          <h3 className="font-semibold text-gray-900">
                            {dept.departmentName}
                          </h3>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${
                            dept.isActive === 1
                              ? "bg-green text-greenDark"
                              : "bg-redLight text-redDark"
                          }`}
                        >
                          {dept.isActive === 1 ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {/* Details */}
                      <div className="space-y-2 mb-3">
                        <div>
                          <span className="text-xs text-gray-500">Description:</span>
                          <div className="text-sm font-medium text-gray-900">
                            {dept.description || 'N/A'}
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Created:</span>
                          <div className="text-sm font-medium text-gray-900">
                            {dept.createdAt ? new Date(dept.createdAt).toLocaleDateString() : 'N/A'}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 pt-3 border-t border-gray-100">
                        <button
                          onClick={() => handleEditDepartment(dept)}
                          className="flex-1 px-3 py-2 text-sm bg-red text-white rounded-md hover:bg-redHover transition"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleDepartment(dept)}
                          className="flex-1 px-3 py-2 text-sm border border-red text-red rounded-md hover:bg-red-50 transition"
                        >
                          {dept.isActive === 1 ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between bg-white rounded-lg shadow-sm border border-gray-200 px-4 py-3">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">
                      Page {currentPage} of {totalPages}
                    </span>
                  </div>

                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded-md border border-gray-300 text-sm font-medium text-main disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              )}

              {/* Records Info */}
              <div className="mt-2 text-center text-sm text-gray-500">
                Showing {startIndex + 1}-{Math.min(endIndex, filteredDepartments.length)} of {filteredDepartments.length} departments
              </div>
            </>
          )}
        </div>

        {/* Add Department Button - Desktop */}
        <div className="mt-6 ml-auto w-max hidden lg:block">
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
          >
            + Add Department
          </button>
        </div>

        {/* Mobile Floating Add Button */}
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
          title="Add Department"
        >
          <FaPlus size={24} />
        </button>

        {/* Add Department Modal */}
        {isAddModalOpen && (
          <DepartmentModal 
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            onSuccess={() => {
              setIsAddModalOpen(false);
              fetchDepartments();
              setToast({
                isVisible: true,
                message: 'Department created successfully!',
              });
            }}
          />
        )}

        {/* Edit Department Modal */}
        {isEditModalOpen && (
          <DepartmentModal 
            isOpen={isEditModalOpen}
            onClose={() => {
              setIsEditModalOpen(false);
              setEditDepartment(null);
            }}
            editDepartment={editDepartment}
            onSuccess={() => {
              setIsEditModalOpen(false);
              setEditDepartment(null);
              fetchDepartments();
              setToast({
                isVisible: true,
                message: 'Department updated successfully!',
              });
            }}
          />
        )}

        {/* Confirmation Modal */}
        {confirmModal.isOpen && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50" onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}>
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-11/12 p-6" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-semibold text-main uppercase tracking-wide mb-4">
                {confirmModal.title}
              </h2>
              <p className="text-gray-600 mb-6">
                {confirmModal.message}
              </p>
              <div className="flex justify-between gap-4">
                <button
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
                >
                  {confirmModal.cancelText}
                </button>
                <button
                  onClick={confirmModal.onConfirm}
                  className={`px-6 py-3 rounded-lg font-semibold uppercase tracking-wide transition cursor-pointer ${
                    confirmModal.isDanger 
                      ? 'bg-red text-white hover:bg-redHover' 
                      : 'bg-red text-white hover:bg-redHover'
                  }`}
                >
                  {confirmModal.confirmText}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        <Toast
          message={toast.message}
          isVisible={toast.isVisible}
          onClose={() => setToast(prev => ({ ...prev, isVisible: false }))}
          duration={5000}
        />
        
      </main>
    </div>
  );
}

// Department Modal Component
function DepartmentModal({ isOpen, onClose, onSuccess, editDepartment = null }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    departmentCode: '',
    departmentName: '',
    description: '',
    isActive: 1,
  });
  const [errors, setErrors] = useState({});

  // Populate form when editing
  useEffect(() => {
    if (editDepartment) {
      setFormData({
        departmentCode: editDepartment.departmentCode || '',
        departmentName: editDepartment.departmentName || '',
        description: editDepartment.description || '',
        isActive: editDepartment.isActive !== undefined ? editDepartment.isActive : 1,
      });
    } else {
      setFormData({
        departmentCode: '',
        departmentName: '',
        description: '',
        isActive: 1,
      });
    }
    setCurrentStep(1);
    setErrors({});
  }, [editDepartment, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
    
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validateStep1 = () => {
    const newErrors = {};
    
    if (!formData.departmentCode.trim()) {
      newErrors.departmentCode = 'Department code is required';
    } else if (formData.departmentCode.length > 20) {
      newErrors.departmentCode = 'Department code must be 20 characters or less';
    }
    
    if (!formData.departmentName.trim()) {
      newErrors.departmentName = 'Department name is required';
    }
    
    return newErrors;
  };

  const handleNextStep = () => {
    const newErrors = validateStep1();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setCurrentStep(2);
  };

  const handlePreviousStep = () => {
    setCurrentStep(1);
  };

  const handleCloseModal = () => {
    setCurrentStep(1);
    setFormData({
      departmentCode: '',
      departmentName: '',
      description: '',
      isActive: 1,
    });
    setErrors({});
    onClose();
  };

  const handleSubmit = async () => {
    try {
      const url = editDepartment 
        ? `${API_BASE}/departments/${editDepartment.id}`
        : `${API_BASE}/departments`;
      
      const method = editDepartment ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `Failed to ${editDepartment ? 'update' : 'create'} department`);
      }

      handleCloseModal();
      onSuccess();
    } catch (err) {
      console.error('Error saving department:', err);
      alert(`Error: ${err.message}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 animate-in fade-in duration-300" onClick={handleCloseModal}>
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-11/12 max-h-90vh overflow-y-auto animate-in slide-in-from-bottom-4 duration-300" onClick={(e) => e.stopPropagation()}>

        {/* Step Indicator */}
        <div className="border-b border-gray-200">
          <div className="flex items-center justify-between h-16">
            {/* Step 1 */}
            <div className="w-full h-full">
              <p
                className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                  currentStep === 1 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}
              >
                {editDepartment ? "Edit Department" : "Department Details"}
              </p>
            </div>

            {/* Step 2 */}
            <div className="w-full h-full">
              <p
                className={`text-sm font-medium h-full flex flex-1 justify-center items-center uppercase tracking-wide ${
                  currentStep === 2 ? "text-white bg-mainTertiary" : "bg-main text-white"
                }`}
              >
                Review
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="py-6 px-6">
          {currentStep === 1 ? (
            // Step 1: Department Details Form
            <div className="space-y-6">
              {/* Department Code */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Department Code <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  name="departmentCode"
                  value={formData.departmentCode}
                  onChange={handleChange}
                  disabled={editDepartment && editDepartment.id === 1}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.departmentCode ? "border-red-500" : "border-gray-300"
                  } ${editDepartment && editDepartment.id === 1 ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  placeholder="e.g., 10-1, 10-2, etc."
                  maxLength={20}
                />
                {errors.departmentCode && (
                  <p className="text-red-500 text-xs mt-1">{errors.departmentCode}</p>
                )}
              </div>

              {/* Department Name */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Department Name <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  name="departmentName"
                  value={formData.departmentName}
                  onChange={handleChange}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.departmentName ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="e.g., Human Resources"
                />
                {errors.departmentName && (
                  <p className="text-red-500 text-xs mt-1">{errors.departmentName}</p>
                )}
              </div>

              {/* Description */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={4}
                  className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 resize-none"
                  placeholder="Enter department description (optional)"
                />
              </div>

              {/* Status */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Status
                </label>
                <select
                  name="isActive"
                  value={formData.isActive}
                  onChange={handleChange}
                  disabled={editDepartment && editDepartment.id === 1}
                  className={`px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    editDepartment && editDepartment.id === 1 ? 'bg-gray-100 cursor-not-allowed' : ''
                  }`}
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                    backgroundPosition: 'right 0.5rem center',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: '1.5em 1.5em',
                    appearance: 'none',
                  }}
                >
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
                </select>
              </div>
            </div>
          ) : (
            // Step 2: Review
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-main uppercase tracking-wide mb-4">
                Review Department Information
              </h3>

              <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Department Code</p>
                  <p className="text-base text-gray-900 font-medium">{formData.departmentCode}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Department Name</p>
                  <p className="text-base text-gray-900">{formData.departmentName}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Description</p>
                  <p className="text-base text-gray-900">{formData.description || 'N/A'}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Status</p>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      formData.isActive === 1
                        ? "bg-green text-greenDark"
                        : "bg-redLight text-redDark"
                    }`}
                  >
                    {formData.isActive === 1 ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-between gap-4">
          {currentStep === 1 ? (
            <>
              <button
                onClick={handleCloseModal}
                className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleNextStep}
                className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
              >
                Next
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handlePreviousStep}
                className="px-6 py-3 border-2 border-red bg-white text-red rounded-lg font-semibold uppercase tracking-wide transition hover:bg-gray-100 cursor-pointer"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover cursor-pointer"
              >
                {editDepartment ? 'Update' : 'Create'} Department
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
