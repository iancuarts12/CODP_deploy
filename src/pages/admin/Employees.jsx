import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SideNav from "../../components/SideNav";
import DateTimeDisplay from "../../components/DateTimeDisplay";
import Profile from "../../components/Profile";
import SearchSection from "../../components/SearchSection";
import Modal from "../../components/Modal";
import Table from "../../components/Table";
import Toast from "../../components/Toast";
import { HiMenu } from "react-icons/hi";
import { MdEdit, MdLockReset } from "react-icons/md";
import { TbUserOff, TbUserCheck } from "react-icons/tb";
import { FaPlus } from "react-icons/fa";
import { API_BASE } from '../../api/apiClient';

export default function Employees() {
  const [searchParams] = useSearchParams();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const userRole = localStorage.getItem('userRole');
  const userDepartmentID = localStorage.getItem('departmentID') || '1';
  const loggedInEmployeeInternalID = parseInt(localStorage.getItem('employeeInternalID')) || null;
  
  // For superadmin, allow department selection; for others, lock to their department
  const [filterValues, setFilterValues] = useState({ 
    department: userRole === 'superadmin' ? '1' : userDepartmentID 
  });
  const [statusFilter, setStatusFilter] = useState("All");
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [positions, setPositions] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [selectedEmployeeID] = useState(searchParams.get('selected') || null);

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

  // Initialize search value from URL parameter
  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchValue(searchParam);
    }
    
    // Check for department parameter in URL (from logs navigation)
    const departmentParam = searchParams.get('department');
    if (departmentParam && userRole === 'superadmin') {
      setFilterValues(prev => ({ ...prev, department: departmentParam }));
    }
  }, [searchParams, userRole]);

  const getActorHeaders = () => {
    const actorUserID = localStorage.getItem("userID");
    return {
      "Content-Type": "application/json",
      "x-user-id": actorUserID || "",
    };
  };

  // ---------------------------------------------------------------------------
  // Fetch departments for superadmin
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const fetchDepartments = async () => {
      if (userRole === 'superadmin') {
        try {
          const response = await fetch(`${API_BASE}/departments`);
          if (response.ok) {
            const data = await response.json();
            setDepartments(data);
          }
        } catch (err) {
          console.error('Error fetching departments:', err);
        }
      }
    };

    fetchDepartments();
  }, [userRole]);

  // ---------------------------------------------------------------------------
  // Fetch unique positions (re-runs whenever the employee list changes so that
  // newly added positions appear in the filter immediately)
  // Filter by department - use filterValues.department for superadmin, userDepartmentID for others
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const fetchPositions = async () => {
      try {
        const deptId = filterValues.department || userDepartmentID;
        const response = await fetch(`${API_BASE}/employees/positions/list?departmentID=${deptId}`);
        if (response.ok) {
          const data = await response.json();
          setPositions(data);
        }
      } catch (err) {
        console.error("Error fetching positions:", err);
      }
    };

    fetchPositions();
  }, [employees, filterValues.department, userDepartmentID]);

  // ---------------------------------------------------------------------------
  // Fetch employees with debounced search and department filter
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (searchValue) {
          params.append("search", searchValue);
        }
        // Add department filter - always include for superadmin
        const deptId = filterValues.department || '1';
        console.log('Fetching employees - userRole:', userRole, 'deptId:', deptId, 'filterValues:', filterValues);
        params.append("departmentID", deptId);

        const url = `${API_BASE}/employees?${params}`;
        console.log('Fetch URL:', url);
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error("Failed to fetch employees");
        }
        const data = await response.json();
        console.log('Received employees:', data.length, 'employees');
        setEmployees(data);
        setError(null);
      } catch (err) {
        console.error("Error fetching employees:", err);
        setError(err.message);
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      fetchEmployees();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchValue, filterValues.department, userRole]);

  // ---------------------------------------------------------------------------
  // Menu helpers
  // ---------------------------------------------------------------------------
  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu  = () => setIsMenuOpen(false);

  // ---------------------------------------------------------------------------
  // Add employee
  // ---------------------------------------------------------------------------
  const handleAddEmployee = async (formData) => {
    try {
      const response = await fetch(`${API_BASE}/employees`, {
        method:  "POST",
        headers: getActorHeaders(),
        body:    JSON.stringify({
          employeeID:    formData.employeeId,
          lastName:      formData.lastName,
          firstName:     formData.firstName,
          position:      formData.position,
          contactNumber: formData.contactNo,
          departmentID:  formData.departmentID, // Include departmentID
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to add employee");
      }

      // Refresh employee list with department filter
      const deptId = filterValues.department || '1';
      const params = new URLSearchParams();
      params.append("departmentID", deptId);
      const updatedResponse = await fetch(`${API_BASE}/employees?${params}`);
      const updatedData     = await updatedResponse.json();
      setEmployees(updatedData);

      setIsModalOpen(false);
      
      // Get department name
      const deptName = departments.find(d => d.id === parseInt(formData.departmentID))?.departmentName || 'Unknown Department';
      const employeeName = `${formData.firstName} ${formData.lastName}`.trim();
      
      setToast({
        isVisible: true,
        message: `Added Employee ${employeeName} under ${deptName}`,
      });
    } catch (err) {
      console.error("Error adding employee:", err);
      alert(`Error: ${err.message}`);
    }
  };

  // ---------------------------------------------------------------------------
  // Edit employee
  // ---------------------------------------------------------------------------
  const handleEditEmployee = async (formData) => {
    try {
      const originalEmployeeID = selectedEmployee.employeeID;

      const response = await fetch(`${API_BASE}/employees/${originalEmployeeID}`, {
        method:  "PUT",
        headers: getActorHeaders(),
        body:    JSON.stringify({
          employeeID:     formData.employeeId,
          lastName:       formData.lastName,
          firstName:      formData.firstName,
          position:       formData.position,
          contactNumber:  formData.contactNo,
          employeeStatus: selectedEmployee.employeeStatus,
          departmentID:   formData.departmentID, // Include departmentID
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to update employee");
      }

      // Refresh employee list with department filter
      const deptId = filterValues.department || '1';
      const params = new URLSearchParams();
      params.append("departmentID", deptId);
      const updatedResponse = await fetch(`${API_BASE}/employees?${params}`);
      const updatedData     = await updatedResponse.json();
      setEmployees(updatedData);

      setIsModalOpen(false);
      setIsEditMode(false);
      setSelectedEmployee(null);
      
      const employeeName = `${formData.firstName} ${formData.lastName}`.trim();
      
      setToast({
        isVisible: true,
        message: `Edited ${employeeName}'s information`,
      });
    } catch (err) {
      console.error("Error updating employee:", err);
      alert(`Error: ${err.message}`);
    }
  };

  // ---------------------------------------------------------------------------
  // Deactivate / activate employee
  //   The backend PUT /employees/:id endpoint automatically syncs the linked
  //   user's userStatus (Active ↔ Inactive), so the Accounts page will reflect
  //   the change the next time it fetches.
  // ---------------------------------------------------------------------------
  const handleDeactivateEmployee = (employeeID, currentStatus, firstName, lastName) => {
    const newStatus = currentStatus === "Active" ? "Inactive" : "Active";
    const action    = currentStatus === "Active" ? "deactivate" : "activate";
    const actionPast = currentStatus === "Active" ? "deactivated" : "activated";
    const employeeName = `${firstName} ${lastName}`.trim();

    setConfirmModal({
      isOpen: true,
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} Employee`,
      message: `Are you sure you want to ${action} "${employeeName}"?`,
      confirmText: action.charAt(0).toUpperCase() + action.slice(1),
      cancelText: 'Cancel',
      isDanger: currentStatus === "Active",
      onConfirm: async () => {
        try {
          const employee = employees.find((emp) => emp.employeeID === employeeID);

          const response = await fetch(`${API_BASE}/employees/${employeeID}`, {
            method:  "PUT",
            headers: getActorHeaders(),
            body:    JSON.stringify({
              ...employee,
              employeeStatus: newStatus,
            }),
          });

          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || `Failed to ${action} employee`);
          }

          // Refresh employee list with department filter
          const deptId = filterValues.department || '1';
          const params = new URLSearchParams();
          params.append("departmentID", deptId);
          const updatedResponse = await fetch(`${API_BASE}/employees?${params}`);
          const updatedData     = await updatedResponse.json();
          setEmployees(updatedData);

          setToast({
            isVisible: true,
            message: newStatus === "Active" 
              ? `Activated ${employeeName}'s Employee Status`
              : `Deactivated ${employeeName}'s Employee Status`,
          });
        } catch (err) {
          console.error(`Error ${action}ing employee:`, err);
          alert(`Error: ${err.message}`);
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Filter / column definitions
  // ---------------------------------------------------------------------------
  const filters = [
    {
      key: "position",
      label: "Position",
      options: positions.map((pos) => ({ value: pos, label: pos })),
    },
  ];

  // Add department filter for superadmin
  if (userRole === 'superadmin' && departments.length > 0) {
    filters.unshift({
      key: "department",
      label: "Department",
      options: departments.map((dept) => ({ 
        value: dept.id.toString(), 
        label: `${dept.departmentName} (${dept.departmentCode})` 
      })),
      noAllOption: true, // Custom flag to prevent "All" option
    });
  }

  const handleFilterChange = (key, value) => {
    setFilterValues((prev) => {
      const newFilters = { ...prev, [key]: value };
      // Reset position filter when department changes
      if (key === 'department') {
        delete newFilters.position;
      }
      return newFilters;
    });
  };

  const columns = [
    {
      key: "employeeID",
      label: "Employee ID",
      className: "text-sm text-gray-900 font-medium",
    },
    {
      key: "lastName",
      label: "Last Name",
      className: "text-sm text-gray-900",
    },
    {
      key: "firstName",
      label: "First Name",
      className: "text-sm text-gray-900",
    },
    {
      key: "position",
      label: "Position",
      className: "text-sm text-gray-600",
    },
    {
      key: "contactNumber",
      label: "Contact No.",
      className: "text-sm text-gray-900",
    },
    {
      key: "employeeStatus",
      label: "Status",
      className: "text-sm",
      render: (value) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
            value === "Active"
              ? "bg-green text-greenDark"
              : "bg-redLight text-redDark"
          }`}
        >
          {value}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-sm",
      render: (_, row) => {
        const isCurrentUser = row.id === loggedInEmployeeInternalID;
        
        return (
          <div className="flex gap-3">
            <button
              onClick={() => {
                setSelectedEmployee(row);
                setIsEditMode(true);
                setIsModalOpen(true);
              }}
              className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
              title="Edit"
            >
              <MdEdit size={24} />
            </button>
            {!isCurrentUser && (
              <button
                onClick={() => handleDeactivateEmployee(row.employeeID, row.employeeStatus, row.firstName, row.lastName)}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer p-1"
                title={row.employeeStatus === "Active" ? "Deactivate" : "Activate"}
              >
                {row.employeeStatus === "Active" ? <TbUserOff size={22} /> : <TbUserCheck size={22} />}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  // Apply filters for mobile view
  const filteredEmployees = employees.filter(employee => {
    // Status filter
    if (statusFilter !== "All" && employee.employeeStatus !== statusFilter) {
      return false;
    }
    // Position filter
    if (filterValues.position && employee.position !== filterValues.position) {
      return false;
    }
    return true;
  });

  // Pagination logic for mobile cards
  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedEmployees = filteredEmployees.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, filterValues, statusFilter]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Side Navigation */}
      <SideNav isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full lg:ml-64">
        {/* Mobile Header */}
        <div className="lg:hidden mb-4 flex items-center justify-between">
          <button
            onClick={toggleMenu}
            className="text-main hover:bg-gray-200 rounded-lg p-2 transition"
            aria-label="Open menu"
          >
            <HiMenu className="text-3xl" />
          </button>
          <div className="flex flex-col items-center">
            {localStorage.getItem('departmentName') && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">
                {localStorage.getItem('departmentName')} ({localStorage.getItem('departmentCode')})
              </p>
            )}
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">EMPLOYEES</p>
          </div>
          <Profile />
        </div>

        {/* Desktop Header Row */}
        <div className="hidden lg:flex flex-row justify-between items-center mb-6">
          <div className="w-64 shrink-0">
            <DateTimeDisplay />
          </div>
          <div className="flex flex-col items-center">
            {localStorage.getItem('departmentName') && (
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                {localStorage.getItem('departmentName')} ({localStorage.getItem('departmentCode')})
              </p>
            )}
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">EMPLOYEES</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search by employee ID, first name, last name, position..."
          filters={filters}
          filterValues={filterValues}
          onFilterChange={handleFilterChange}
          columns={columns}
          visibleColumns={visibleColumns}
          onColumnVisibilityChange={(columnKey, isVisible) => {
            setVisibleColumns((prev) => ({
              ...prev,
              [columnKey]: isVisible,
            }));
          }}
          onResetFilters={() => {
            setSearchValue("");
            // Reset to user's department (or EDPS for superadmin)
            setFilterValues({ 
              department: userRole === 'superadmin' ? '1' : userDepartmentID 
            });
            setStatusFilter("All");
            setVisibleColumns({});
            setResetKey((k) => k + 1);
          }}
        />

        {/* Desktop Table */}
        <div className="hidden md:block">
          <Table
            data={employees}
            columns={columns}
            loading={loading}
            error={error}
            itemsPerPage={10}
            statusOptions={["All", "Active", "Inactive"]}
            statusField="employeeStatus"
            currentStatusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            emptyMessage="No employees found"
            visibleColumns={visibleColumns}
            resetKey={resetKey}
            rowKeyField="employeeID"
            initialSelectedRowID={selectedEmployeeID}
            additionalFilters={Object.fromEntries(
              Object.entries(filterValues).filter(([key]) => key !== 'department')
            )}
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
          ) : filteredEmployees.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              No employees found
            </div>
          ) : (
            <>
              {/* Cards */}
              <div className="space-y-3">
                {paginatedEmployees.map((employee) => {
                  const isCurrentUser = employee.id === loggedInEmployeeInternalID;
                  
                  return (
                    <div
                      key={employee.employeeID}
                      className={`bg-white rounded-lg shadow-sm border transition-all ${
                        selectedEmployeeID === employee.employeeID
                          ? 'border-red ring-2 ring-red ring-opacity-50'
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="p-4">
                        {/* Header Row */}
                        <div className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                          <div>
                            <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                              {employee.employeeID}
                            </div>
                            <h3 className="font-semibold text-gray-900">
                              {employee.firstName} {employee.lastName}
                            </h3>
                          </div>
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${
                              employee.employeeStatus === "Active"
                                ? "bg-green text-greenDark"
                                : "bg-redLight text-redDark"
                            }`}
                          >
                            {employee.employeeStatus}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="space-y-2 mb-3">
                          <div>
                            <span className="text-xs text-gray-500">Position:</span>
                            <div className="text-sm font-medium text-gray-900">{employee.position}</div>
                          </div>
                          <div>
                            <span className="text-xs text-gray-500">Contact:</span>
                            <div className="text-sm font-medium text-gray-900">{employee.contactNumber}</div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-3 border-t border-gray-100">
                          <button
                            onClick={() => {
                              setSelectedEmployee(employee);
                              setIsEditMode(true);
                              setIsModalOpen(true);
                            }}
                            className="flex-1 px-3 py-2 text-sm bg-red text-white rounded-md hover:bg-redHover transition"
                          >
                            Edit
                          </button>
                          {!isCurrentUser && (
                            <button
                              onClick={() => handleDeactivateEmployee(employee.employeeID, employee.employeeStatus, employee.firstName, employee.lastName)}
                              className="flex-1 px-3 py-2 text-sm border border-red text-red rounded-md hover:bg-red-50 transition"
                            >
                              {employee.employeeStatus === "Active" ? "Deactivate" : "Activate"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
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
                Showing {startIndex + 1}-{Math.min(endIndex, filteredEmployees.length)} of {filteredEmployees.length} employees
              </div>
            </>
          )}
        </div>

        {/* Add Employee Button - Desktop */}
        <div className="mt-6 ml-auto w-max hidden lg:block">
          <button
            onClick={() => {
              setIsEditMode(false);
              setSelectedEmployee(null);
              setIsModalOpen(true);
            }}
            className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
          >
            + Add Employee
          </button>
        </div>

        {/* Mobile Floating Add Button */}
        <button
          onClick={() => {
            setIsEditMode(false);
            setSelectedEmployee(null);
            setIsModalOpen(true);
          }}
          className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
          title="Add Employee"
        >
          <FaPlus size={24} />
        </button>

        {/* Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setIsEditMode(false);
            setSelectedEmployee(null);
          }}
          onSubmit={isEditMode ? handleEditEmployee : handleAddEmployee}
          isEditMode={isEditMode}
          editData={selectedEmployee}
          positions={positions}
        />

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
                  className={`px-6 py-3 rounded-lg font-semibold uppercase tracking-wide transition cursor-pointer bg-red text-white hover:bg-redHover`}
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
