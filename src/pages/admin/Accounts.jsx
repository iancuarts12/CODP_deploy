import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SideNav from "../../components/SideNav";
import DateTimeDisplay from "../../components/DateTimeDisplay";
import Profile from "../../components/Profile";
import SearchSection from "../../components/SearchSection";
import Table from "../../components/Table";
import Toast from "../../components/Toast";
import { HiMenu } from "react-icons/hi";
import { MdEdit, MdLockReset } from "react-icons/md";
import { TbUserOff, TbUserCheck } from "react-icons/tb";
import { FaPlus } from "react-icons/fa";
import { API_BASE } from '../../api/apiClient';

export default function Accounts() {
  const [searchParams] = useSearchParams();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const userRole = localStorage.getItem('userRole');
  const userDepartmentID = localStorage.getItem('departmentID') || '1';
  
  // For superadmin, allow department selection; for others, lock to their department
  const [filterValues, setFilterValues] = useState({ 
    department: userRole === 'superadmin' ? '1' : userDepartmentID 
  });
  const [statusFilter, setStatusFilter] = useState("All");
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState(null);
  const [selectedUsername] = useState(searchParams.get('selected') || null);
  
  // Pagination state for mobile cards
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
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

  // Listen for toast events from child components (AddUserModal)
  useEffect(() => {
    const handleShowToast = (e) => {
      setToast({
        isVisible: true,
        message: e.detail.message,
      });
    };

    window.addEventListener('showToast', handleShowToast);
    return () => window.removeEventListener('showToast', handleShowToast);
  }, []);

  // Fetch departments for superadmin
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

  // Fetch accounts from API with search and department filter
  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (searchValue) {
          params.append('search', searchValue);
        }
        // Add department filter
        const deptId = filterValues.department || '1';
        params.append("departmentID", deptId);
        
        const response = await fetch(`${API_BASE}/accounts?${params}`);
        if (!response.ok) {
          throw new Error('Failed to fetch accounts');
        }
        const data = await response.json();
        setAccounts(data);
        setError(null);
      } catch (err) {
        console.error('Error fetching accounts:', err);
        setError(null);
        setAccounts([]);
      } finally {
        setLoading(false);
      }
    };

    // Debounce search
    const timer = setTimeout(() => {
      fetchAccounts();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchValue, filterValues.department]);

  // Edit account handler
  const handleEditAccount = (user) => {
    setEditUser(user);
    setIsEditUserModalOpen(true);
  };

  // Reset password handler
  const handleResetPassword = (userID, username) => {
    setResetPasswordUser({ userID, username });
    setIsResetPasswordModalOpen(true);
  };

  // Fetch employees for user creation
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        // For superadmin, fetch ALL employees from ALL departments
        // For non-superadmin, the backend will automatically filter by their department
        const employeesResponse = await fetch(`${API_BASE}/employees`, {
          headers: {
            'x-user-id': localStorage.getItem('userID'),
            'x-user-role': localStorage.getItem('userRole'),
            'x-department-id': localStorage.getItem('departmentID'),
          },
        });
        
        if (!employeesResponse.ok) {
          throw new Error('Failed to fetch employees');
        }
        
        const employeesData = await employeesResponse.json();
        
        // Fetch ALL accounts (without department filter) to properly exclude employees with accounts
        const allAccountsResponse = await fetch(`${API_BASE}/accounts`, {
          headers: {
            'x-user-id': localStorage.getItem('userID'),
            'x-user-role': localStorage.getItem('userRole'),
            'x-department-id': localStorage.getItem('departmentID'),
          },
        });
        
        if (!allAccountsResponse.ok) {
          throw new Error('Failed to fetch accounts');
        }
        
        const allAccountsData = await allAccountsResponse.json();
        
        console.log('[Accounts] Total employees fetched:', employeesData.length);
        console.log('[Accounts] Total accounts (all departments):', allAccountsData.length);
        console.log('[Accounts] Account employeeIDs:', allAccountsData.map(acc => acc.employeeID));
        
        // Filter only active employees without accounts
        const employeesWithoutAccounts = employeesData.filter(emp => {
          const hasAccount = allAccountsData.some(acc => acc.employeeID === emp.employeeID);
          const isActive = emp.employeeStatus === 'Active';
          
          if (hasAccount) {
            console.log('[Accounts] Filtering out employee (has account):', emp.employeeID, emp.firstName, emp.lastName);
          }
          
          return isActive && !hasAccount;
        });
        
        console.log('[Accounts] Employees without accounts:', employeesWithoutAccounts.length);
        setEmployees(employeesWithoutAccounts);
      } catch (err) {
        console.error('Error fetching employees:', err);
      }
    };

    if (isAddUserModalOpen) {
      fetchEmployees();
    }
  }, [isAddUserModalOpen]);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const handleToggleAccount = (userID, currentStatus, username, employeeStatus, employeeName) => {
    const newStatus = currentStatus === 'Activated' ? 'Deactivated' : 'Activated';
    const action = currentStatus === 'Activated' ? 'deactivate' : 'activate';
    const actionPast = currentStatus === 'Activated' ? 'deactivated' : 'activated';
    
    setConfirmModal({
      isOpen: true,
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} Account`,
      message: `Are you sure you want to ${action} "${username}"? This will only affect the user's account access, not their employee status.`,
      confirmText: action.charAt(0).toUpperCase() + action.slice(1),
      cancelText: 'Cancel',
      isDanger: currentStatus === 'Activated',
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_BASE}/users/${userID}/toggle-status`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'x-user-id': localStorage.getItem('userID'),
              'x-user-role': localStorage.getItem('userRole'),
              'x-department-id': localStorage.getItem('departmentID'),
            },
            body: JSON.stringify({
              userStatus: newStatus,
              updateEmployeeStatus: false, // Don't update employee status from Accounts page
            }),
          });

          const result = await response.json();

          if (!response.ok) {
            // Show error in toast instead of alert
            setToast({
              isVisible: true,
              message: result.error || `Failed to ${action} account`,
            });
            setConfirmModal(prev => ({ ...prev, isOpen: false }));
            return;
          }

          // Refresh the accounts list with current department filter
          const params = new URLSearchParams();
          const deptId = filterValues.department || '1';
          params.append("departmentID", deptId);
          const updatedResponse = await fetch(`${API_BASE}/accounts?${params}`, {
            headers: {
              'x-user-id': localStorage.getItem('userID'),
              'x-user-role': localStorage.getItem('userRole'),
              'x-department-id': localStorage.getItem('departmentID'),
            },
          });
          const updatedData = await updatedResponse.json();
          setAccounts(updatedData);

          setToast({
            isVisible: true,
            message: `Account ${actionPast} successfully!`,
          });
        } catch (err) {
          console.error(`Error ${action}ing account:`, err);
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

  const filters = [
    {
      key: "accessRole",
      label: "Access Role",
      options: [
        { value: "admin", label: "Admin" },
        { value: "documentManager", label: "Document Manager" },
        { value: "documentViewer", label: "Document Viewer" },
        { value: "propertyCustodian", label: "Property Custodian" },
        { value: "propertyViewer", label: "Property Viewer" },
      ],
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
      noAllOption: true,
    });
  }

  const handleFilterChange = (key, value) => {
    setFilterValues((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const currentUserID = localStorage.getItem('userID');

  // Apply filters for mobile view
  const filteredAccounts = accounts.filter(account => {
    // Status filter
    if (statusFilter !== "All" && account.accountStatus !== statusFilter) {
      return false;
    }
    // Access role filter
    if (filterValues.accessRole && account.accessRole !== filterValues.accessRole) {
      return false;
    }
    return true;
  });

  // Pagination logic for mobile cards
  const totalPages = Math.ceil(filteredAccounts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedAccounts = filteredAccounts.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, filterValues, statusFilter]);

  // Table columns configuration
  const columns = [
    {
      key: "employeeID",
      label: "Employee ID",
      className: "text-sm text-gray-900 font-medium",
    },
    {
      key: "username",
      label: "Username",
      className: "text-sm text-gray-900",
    },
    {
      key: "name",
      label: "Name",
      className: "text-sm text-gray-900",
      render: (_, row) => `${row.firstName || ''} ${row.lastName || ''}`.trim() || 'N/A',
    },
    {
      key: "accessRole",
      label: "Access Role",
      className: "text-sm text-gray-600",
      render: (value) => {
        const roleLabels = {
          superadmin: "Superadmin",
          admin: "Admin",
          documentManager: "Document Manager",
          documentViewer: "Document Viewer",
          propertyCustodian: "Property Custodian",
          propertyViewer: "Property Viewer",
        };
        return roleLabels[value] || value;
      },
    },
    {
      key: "lastLogin",
      label: "Last Login",
      className: "text-sm text-gray-900",
      render: (value) => (
        value ? new Date(value).toLocaleString() : "Never"
      ),
    },
    {
      key: "accountStatus",
      label: "Status",
      className: "text-sm",
      render: (value) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
            value === "Activated"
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
        // Hide actions if current user is admin and row user is superadmin
        if (userRole === 'admin' && row.accessRole === 'superadmin') {
          return null;
        }
        
        return (
          <div className="flex gap-3">
            <button
              onClick={() => handleEditAccount(row)}
              className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
              title="Edit"
            >
              <MdEdit size={20} />
            </button>

            <button
              onClick={() => handleResetPassword(row.userID, row.username)}
              className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer p-1"
              title="Reset password"
            >
              <MdLockReset size={22} />
            </button>

            {String(row.userID) !== String(currentUserID) && (
              <button 
                onClick={() => handleToggleAccount(
                  row.userID, 
                  row.accountStatus, 
                  row.username,
                  row.employeeStatus,
                  `${row.firstName} ${row.lastName}`.trim()
                )}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer p-1"
                title={row.accountStatus === 'Activated' ? 'Deactivate' : 'Activate'}
              >
                {row.accountStatus === 'Activated' ? <TbUserOff size={22} /> : <TbUserCheck size={22} />}
              </button>
            )}
          </div>
        );
      },
    },
  ];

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
            {localStorage.getItem('departmentName') && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">
                {localStorage.getItem('departmentName')} ({localStorage.getItem('departmentCode')})
              </p>
            )}
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">ACCOUNTS</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">ACCOUNTS</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        {/* Mobile DateTimeDisplay - Below header */}
        <div className="lg:hidden mb-6">
          <DateTimeDisplay />
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search employee ID, username, name..."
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

        {/* Desktop Table Component */}
        <div className="hidden md:block">
          <Table
            data={accounts}
            columns={columns}
            loading={loading}
            error={error}
            itemsPerPage={10}
            statusOptions={["All", "Activated", "Deactivated"]}
            statusField="accountStatus"
            currentStatusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            emptyMessage="No accounts found"
            rowKeyField="username"
            initialSelectedRowID={selectedUsername}
            additionalFilters={Object.fromEntries(
              Object.entries(filterValues).filter(([key]) => key !== 'department')
            )}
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
          ) : filteredAccounts.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              No accounts found
            </div>
          ) : (
            <>
              {/* Cards */}
              <div className="space-y-3">
                {paginatedAccounts.map((account) => (
                  <div
                    key={account.employeeID}
                    className="bg-white rounded-lg shadow-sm border border-gray-200"
                  >
                    <div className="p-4">
                      {/* Header Row */}
                      <div className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                        <div>
                          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                            {account.employeeID}
                          </div>
                          <h3 className="font-semibold text-gray-900">
                            {account.firstName} {account.lastName}
                          </h3>
                          <p className="text-sm text-gray-600 mt-1">@{account.username}</p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${
                            account.accountStatus === "Activated"
                              ? "bg-green text-greenDark"
                              : "bg-redLight text-redDark"
                          }`}
                        >
                          {account.accountStatus}
                        </span>
                      </div>

                      {/* Details */}
                      <div className="space-y-2 mb-3">
                        <div>
                          <span className="text-xs text-gray-500">Role:</span>
                          <div className="text-sm font-medium text-gray-900">
                            {(() => {
                              const roleLabels = {
                                superadmin: "Superadmin",
                                admin: "Admin",
                                documentManager: "Document Manager",
                                documentViewer: "Document Viewer",
                                propertyCustodian: "Property Custodian",
                                propertyViewer: "Property Viewer",
                              };
                              return roleLabels[account.accessRole] || account.accessRole;
                            })()}
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Last Login:</span>
                          <div className="text-sm font-medium text-gray-900">
                            {account.lastLogin ? new Date(account.lastLogin).toLocaleString() : "Never"}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      {!(userRole === 'admin' && account.accessRole === 'superadmin') && (
                        <div className="flex gap-2 pt-3 border-t border-gray-100">
                          <button
                            onClick={() => handleEditAccount(account)}
                            className="flex-1 px-3 py-2 text-sm bg-red text-white rounded-md hover:bg-redHover transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleResetPassword(account.userID, account.username)}
                            className="flex-1 px-3 py-2 text-sm border border-red text-red rounded-md hover:bg-red-50 transition"
                          >
                            Reset Password
                          </button>
                          {String(account.userID) !== String(currentUserID) && (
                            <button
                              onClick={() => handleToggleAccount(
                                account.userID,
                                account.accountStatus,
                                account.username,
                                account.employeeStatus,
                                `${account.firstName} ${account.lastName}`.trim()
                              )}
                              className="px-3 py-2 text-sm border border-red text-red rounded-md hover:bg-red-50 transition"
                            >
                              {account.accountStatus === 'Activated' ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </div>
                      )}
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
                Showing {startIndex + 1}-{Math.min(endIndex, filteredAccounts.length)} of {filteredAccounts.length} accounts
              </div>
            </>
          )}
        </div>

        {/* Add User Button - Desktop */}
        <div className="mt-6 ml-auto w-max hidden lg:block">
          <button 
            onClick={() => setIsAddUserModalOpen(true)}
            className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
          >
            + Add User
          </button>
        </div>

        {/* Mobile Floating Add Button */}
        <button
          onClick={() => setIsAddUserModalOpen(true)}
          className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
          title="Add User"
        >
          <FaPlus size={24} />
        </button>

        {/* Add User Modal */}
        {isAddUserModalOpen && (
          <AddUserModal 
            isOpen={isAddUserModalOpen}
            onClose={() => setIsAddUserModalOpen(false)}
            employees={employees}
            onSuccess={() => {
              setIsAddUserModalOpen(false);
              // Refresh accounts with current department filter
              const params = new URLSearchParams();
              const deptId = filterValues.department || '1';
              params.append("departmentID", deptId);
              fetch(`${API_BASE}/accounts?${params}`, {
                headers: {
                  'x-user-id': localStorage.getItem('userID'),
                  'x-user-role': localStorage.getItem('userRole'),
                  'x-department-id': localStorage.getItem('departmentID'),
                },
              })
                .then(res => res.json())
                .then(data => setAccounts(data));
            }}
          />
        )}

        {/* Edit User Modal */}
        {isEditUserModalOpen && (
          <AddUserModal 
            isOpen={isEditUserModalOpen}
            onClose={() => setIsEditUserModalOpen(false)}
            employees={employees}
            editUser={editUser}
            onSuccess={() => {
              setIsEditUserModalOpen(false);
              setEditUser(null);
              // Refresh accounts with current department filter
              const params = new URLSearchParams();
              const deptId = filterValues.department || '1';
              params.append("departmentID", deptId);
              fetch(`${API_BASE}/accounts?${params}`, {
                headers: {
                  'x-user-id': localStorage.getItem('userID'),
                  'x-user-role': localStorage.getItem('userRole'),
                  'x-department-id': localStorage.getItem('departmentID'),
                },
              })
                .then(res => res.json())
                .then(data => setAccounts(data));
            }}
          />
        )}

        {/* Reset Password Modal */}
        {isResetPasswordModalOpen && (
          <ResetPasswordModal 
            isOpen={isResetPasswordModalOpen}
            onClose={() => {
              setIsResetPasswordModalOpen(false);
              setResetPasswordUser(null);
            }}
            user={resetPasswordUser}
            onSuccess={() => {
              setIsResetPasswordModalOpen(false);
              setResetPasswordUser(null);
              // Refresh accounts with current department filter
              const params = new URLSearchParams();
              const deptId = filterValues.department || '1';
              params.append("departmentID", deptId);
              fetch(`${API_BASE}/accounts?${params}`)
                .then(res => res.json())
                .then(data => setAccounts(data));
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

// Add User Modal Component
function AddUserModal({ isOpen, onClose, employees: initialEmployees, onSuccess, editUser = null }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    employeeID: '',
    username: '',
    password: '',
    accessRole: 'documentViewer',
    departmentID: localStorage.getItem('departmentID') || '1',
  });
  const [errors, setErrors] = useState({});
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const userRole = localStorage.getItem('userRole');

  // Fetch departments for superadmin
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

    if (isOpen) {
      fetchDepartments();
    }
  }, [isOpen, userRole]);

  // Filter employees by selected department
  useEffect(() => {
    const filterEmployeesByDepartment = async () => {
      if (!isOpen) return;
      
      // For non-superadmin, use all initialEmployees (already filtered by their department)
      if (userRole !== 'superadmin') {
        console.log('[AddUserModal] Using initialEmployees for non-superadmin:', initialEmployees.length);
        setFilteredEmployees(initialEmployees);
        return;
      }

      // For superadmin, filter by selected department
      if (!formData.departmentID) {
        console.log('[AddUserModal] No department selected, clearing employees');
        setFilteredEmployees([]);
        return;
      }

      console.log('[AddUserModal] Filtering employees for departmentID:', formData.departmentID);
      
      // Filter initialEmployees by departmentID
      const deptFiltered = initialEmployees.filter(emp => 
        emp.departmentID === parseInt(formData.departmentID)
      );
      
      console.log('[AddUserModal] Filtered employees:', deptFiltered.length);
      setFilteredEmployees(deptFiltered);
    };

    filterEmployeesByDepartment();
  }, [isOpen, initialEmployees, formData.departmentID, userRole]);

  // Populate form when editing
  useEffect(() => {
    if (editUser) {
      setFormData({
        employeeID: editUser.employeeID || '',
        username: editUser.username || '',
        password: '',
        accessRole: editUser.accessRole || 'documentViewer',
        departmentID: editUser.departmentID || localStorage.getItem('departmentID') || '1',
      });

      const employee = initialEmployees.find(emp => emp.employeeID === editUser.employeeID);
      setSelectedEmployee(employee || null);
    } else {
      // For superadmin, start with no department selected
      setFormData({
        employeeID: '',
        username: '',
        password: '',
        accessRole: 'documentViewer',
        departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
      });
      setSelectedEmployee(null);
    }
    setCurrentStep(1);
    setErrors({});
  }, [editUser, initialEmployees, isOpen, userRole]);

  const handleEmployeeInputChange = (e) => {
    const val = e.target.value;
    setFormData(prev => ({ ...prev, employeeID: val }));
    setShowEmployeeSuggestions(true);
    // Clear error
    if (errors.employeeID) {
      setErrors(prev => ({ ...prev, employeeID: null }));
    }
  };

  const selectEmployee = (emp) => {
    setFormData(prev => ({ ...prev, employeeID: emp.employeeID }));
    setSelectedEmployee(emp);
    setShowEmployeeSuggestions(false);
    if (errors.employeeID) {
      setErrors(prev => ({ ...prev, employeeID: null }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // If department changes, clear employee selection
    if (name === 'departmentID') {
      setFormData(prev => ({
        ...prev,
        departmentID: value,
        employeeID: '', // Clear employee selection
      }));
      setSelectedEmployee(null);
      setShowEmployeeSuggestions(false);
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
      }));
    }
    
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validateStep1 = () => {
    const newErrors = {};
    
    // Validate fields
    if (!formData.employeeID) {
      newErrors.employeeID = 'Please select an employee';
    }
    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    }

    // If creating a new user, require password
    if (!editUser) {
      if (!formData.password) {
        newErrors.password = 'Temporary password is required';
      } else if (formData.password.length < 6) {
        newErrors.password = 'Password must be at least 6 characters';
      }
    }
    
    return newErrors;
  };

  const handleNextStep = () => {
    // Check if user is trying to edit their own access role
    if (editUser) {
      const currentUserID = localStorage.getItem('userID');
      const currentUserRole = localStorage.getItem('userRole');
      
      if (String(editUser.userID) === String(currentUserID) && formData.accessRole !== currentUserRole) {
        setErrors(prev => ({ ...prev, accessRole: "You can't change your own Access Role" }));
        return;
      }
    }
    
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
      employeeID: '',
      username: '',
      password: '',
      accessRole: 'documentViewer',
      departmentID: userRole === 'superadmin' ? '' : (localStorage.getItem('departmentID') || '1'),
    });
    setErrors({});
    setSelectedEmployee(null);
    setShowEmployeeSuggestions(false);
    onClose();
  };

  const handleSubmit = async () => {
    try {
      if (editUser) {
        // Update existing user
        const response = await fetch(`${API_BASE}/users/${editUser.userID}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': localStorage.getItem('userID'),
            'x-user-role': localStorage.getItem('userRole'),
            'x-department-id': localStorage.getItem('departmentID'),
          },
          body: JSON.stringify({
            username: formData.username,
            accessRole: formData.accessRole,
          }),
        });

        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || 'Failed to update user');
        }

        // Show toast via a custom event that parent can listen to
        window.dispatchEvent(new CustomEvent('showToast', { detail: { message: 'User updated successfully!' } }));
        handleCloseModal();
        onSuccess();
      } else {
        // Create new user
        const response = await fetch(`${API_BASE}/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': localStorage.getItem('userID'),
            'x-user-role': localStorage.getItem('userRole'),
            'x-department-id': localStorage.getItem('departmentID'),
          },
          body: JSON.stringify({
            employeeID: formData.employeeID,
            username: formData.username,
            password: formData.password,
            accessRole: formData.accessRole,
            departmentID: formData.departmentID,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Failed to create user');
        }

        // Show toast via a custom event that parent can listen to
        window.dispatchEvent(new CustomEvent('showToast', { detail: { message: 'User created successfully!' } }));
        handleCloseModal();
        onSuccess();
      }
    } catch (err) {
      console.error('Error saving user:', err);
      alert(`Error: ${err.message}`);
    }
  };

  const getAccessRoleLabel = (role) => {
    const roleLabels = {
      superadmin: 'Superadmin',
      admin: 'Admin',
      documentManager: 'Document Manager',
      documentViewer: 'Document Viewer',
      propertyCustodian: 'Property Custodian',
      propertyViewer: 'Property Viewer',
    };
    return roleLabels[role] || role;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 animate-in fade-in duration-300" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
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
                {editUser ? "Edit User" : "User Details"}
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
            // Step 1: User Details Form
            <div className="space-y-6">
              {/* Department - Only show for superadmin and only when creating new user */}
              {userRole === 'superadmin' && !editUser && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Department <span className="text-red-500">*</span>
                  </label>
                  {departments.length > 0 ? (
                    <select
                      name="departmentID"
                      value={formData.departmentID}
                      onChange={handleChange}
                      className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                        backgroundPosition: 'right 0.5rem center',
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '1.5em 1.5em',
                        appearance: 'none',
                      }}
                    >
                      <option value="">Select Department</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>
                          {dept.departmentName} ({dept.departmentCode})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="px-4 py-3 border border-gray-300 rounded-lg bg-gray-100">
                      Loading departments...
                    </div>
                  )}
                  <p className="text-xs text-gray-500">Select department first - other fields will be enabled</p>
                </div>
              )}

              {/* Employee Selection */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Select Employee
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="employeeID"
                    value={formData.employeeID}
                    onChange={handleEmployeeInputChange}
                    onFocus={() => setShowEmployeeSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowEmployeeSuggestions(false), 120)}
                    disabled={!!editUser || (userRole === 'superadmin' && !formData.departmentID)}
                    placeholder="Start typing employee ID or name..."
                    className={`w-full px-4 py-3 border rounded-lg block focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${errors.employeeID ? "border-red-500" : "border-gray-300"} ${(editUser || (userRole === 'superadmin' && !formData.departmentID)) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  />

                  {/* Suggestions dropdown */}
                  {showEmployeeSuggestions && filteredEmployees && filteredEmployees.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded shadow-md z-50 max-h-48 overflow-auto">
                      {filteredEmployees
                        .filter(emp => `${emp.employeeID} ${emp.firstName} ${emp.lastName} ${emp.position}`.toLowerCase().includes((formData.employeeID || '').toLowerCase()))
                        .map(emp => (
                          <button
                            key={emp.employeeID}
                            type="button"
                            onMouseDown={() => selectEmployee(emp)}
                            className="w-full text-left px-4 py-2 hover:bg-gray-50"
                          >
                            {emp.employeeID} - {emp.firstName} {emp.lastName} ({emp.position})
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {errors.employeeID && (
                  <p className="text-red-500 text-xs mt-1">{errors.employeeID}</p>
                )}
                {filteredEmployees.length === 0 && !editUser && (
                  <p className="text-gray-500 text-xs">No available employees in this department.</p>
                )}
              </div>

              {/* Selected Employee Details */}
              {selectedEmployee && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                  <p className="text-sm"><strong>Name:</strong> {selectedEmployee.firstName} {selectedEmployee.lastName}</p>
                  <p className="text-sm"><strong>Position:</strong> {selectedEmployee.position}</p>
                  <p className="text-sm"><strong>Contact:</strong> {selectedEmployee.contactNumber}</p>
                </div>
              )}

              {/* Username */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Username
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  disabled={!editUser && userRole === 'superadmin' && !formData.departmentID}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.username ? "border-red-500" : "border-gray-300"
                  } ${(!editUser && userRole === 'superadmin' && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  placeholder="Enter username"
                />
                {errors.username && (
                  <p className="text-red-500 text-xs mt-1">{errors.username}</p>
                )}
              </div>

              {/* Set Temporary Password */}
              {!editUser && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    Set Temporary Password
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    disabled={userRole === 'superadmin' && !formData.departmentID}
                    className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                      errors.password ? "border-red-500" : "border-gray-300"
                    } ${(userRole === 'superadmin' && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                    placeholder="Enter temporary password"
                  />
                  {errors.password && (
                    <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                  )}

                </div>
              )}

              {/* Access Role */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Access Role
                </label>
                <select
                  name="accessRole"
                  value={formData.accessRole}
                  onChange={handleChange}
                  disabled={userRole === 'superadmin' && !editUser && !formData.departmentID}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.accessRole ? "border-red-500" : "border-gray-300"
                  } ${(userRole === 'superadmin' && !editUser && !formData.departmentID) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                    backgroundPosition: 'right 0.5rem center',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: '1.5em 1.5em',
                    appearance: 'none',
                  }}
                >
                  {editUser && editUser.accessRole === 'superadmin' && <option value="superadmin">Superadmin</option>}
                  <option value="admin">Admin</option>
                  <option value="documentManager">Document Manager</option>
                  <option value="documentViewer">Document Viewer</option>
                  <option value="propertyCustodian">Property Custodian</option>
                  <option value="propertyViewer">Property Viewer</option>
                </select>
                {errors.accessRole && (
                  <p className="text-red-500 text-xs mt-1">{errors.accessRole}</p>
                )}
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
                  disabled={!editUser && filteredEmployees.length === 0}
                  className="px-6 py-3 bg-red text-white rounded-lg font-semibold uppercase tracking-wide transition hover:bg-redHover disabled:bg-gray-400 disabled:cursor-not-allowed cursor-pointer"
                >
                  {editUser ? "Review Changes" : "Next Step"}
                </button>
              </div>
            </div>
          ) : (
            // Step 2: Review
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-lg p-6 space-y-5">
                {/* Employee ID */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Employee ID
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.employeeID}
                  </p>
                </div>

                {/* Employee Name */}
                {selectedEmployee && (
                  <div className="border-b border-gray-200 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Employee Name
                    </p>
                    <p className="text-base font-medium text-gray-900">
                      {selectedEmployee.firstName} {selectedEmployee.lastName}
                    </p>
                  </div>
                )}

                {/* Position */}
                {selectedEmployee && (
                  <div className="border-b border-gray-200 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Position
                    </p>
                    <p className="text-base font-medium text-gray-900">
                      {selectedEmployee.position}
                    </p>
                  </div>
                )}

                {/* Username */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Username
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {formData.username}
                  </p>
                </div>

                {/* Temporary Password (only show for new users) */}
                {!editUser && (
                  <div className="border-b border-gray-200 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Temporary Password
                    </p>
                    <p className="text-base font-medium text-gray-900">
                      {'•'.repeat(formData.password.length)}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">User must change on first login</p>
                  </div>
                )}

                {/* Access Role */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Access Role
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {getAccessRoleLabel(formData.accessRole)}
                  </p>
                </div>

                {/* Department - Only show for superadmin */}
                {userRole === 'superadmin' && !editUser && departments.length > 0 && (
                  <div className="border-b border-gray-200 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      Department
                    </p>
                    <p className="text-base font-medium text-gray-900">
                      {departments.find(d => d.id === parseInt(formData.departmentID))?.departmentName || 'N/A'} 
                      {' '}
                      ({departments.find(d => d.id === parseInt(formData.departmentID))?.departmentCode || 'N/A'})
                    </p>
                  </div>
                )}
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
                  {editUser ? "Confirm Edit" : "Create User"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


// Reset Password Modal Component
function ResetPasswordModal({ isOpen, onClose, user, onSuccess }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    password: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      setFormData({ password: '' });
      setCurrentStep(1);
      setErrors({});
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
    
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validateStep1 = () => {
    const newErrors = {};
    
    if (!formData.password) {
      newErrors.password = 'Temporary password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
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
    setFormData({ password: '' });
    setErrors({});
    onClose();
  };

  const handleSubmit = async () => {
    try {
      const response = await fetch(`${API_BASE}/users/${user.userID}/reset-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': localStorage.getItem('userID') || '',
        },
        body: JSON.stringify({
          newPassword: formData.password,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Failed to reset password');
      }

      window.dispatchEvent(new CustomEvent('showToast', { 
        detail: { message: 'Password reset successfully!' } 
      }));
      handleCloseModal();
      onSuccess();
    } catch (err) {
      console.error('Error resetting password:', err);
      alert(`Error: ${err.message}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 animate-in fade-in duration-300" onMouseDown={(e) => e.target === e.currentTarget && handleCloseModal()}>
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
                Reset Password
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
            // Step 1: Password Form
            <div className="space-y-6">
              {/* User Info */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <p className="text-sm"><strong>Username:</strong> {user?.username}</p>
                <p className="text-xs text-gray-600">You are resetting the password for this user.</p>
              </div>

              {/* Set Temporary Password */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Set Temporary Password
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`px-4 py-3 border rounded-lg focus:outline-none focus:border-red focus:ring-2 focus:ring-red focus:ring-opacity-20 ${
                    errors.password ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Enter temporary password"
                />
                {errors.password && (
                  <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                )}
                <p className="text-xs text-gray-500">User must change this password on first login</p>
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
          ) : (
            // Step 2: Review
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-lg p-6 space-y-5">
                {/* Username */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Username
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {user?.username}
                  </p>
                </div>

                {/* Temporary Password */}
                <div className="border-b border-gray-200 pb-4 last:border-b-0">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    Temporary Password
                  </p>
                  <p className="text-base font-medium text-gray-900">
                    {'•'.repeat(formData.password.length)}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">User must change on first login</p>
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
                  Reset Password
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
