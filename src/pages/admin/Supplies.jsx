import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SideNav from "../../components/SideNav";
import DateTimeDisplay from "../../components/DateTimeDisplay";
import Profile from "../../components/Profile";
import SearchSection from "../../components/SearchSection";
import Table from "../../components/Table";
import AddSupplyModal from "../../components/AddSupplyModal";
import EditSupplyModal from "../../components/EditSupplyModal";
import IssueSupplyModal from "../../components/IssueSupplyModal";
import IssuanceHistoryModal from "../../components/IssuanceHistoryModal";
import Toast from "../../components/Toast";
import { HiMenu } from "react-icons/hi";
import { MdEdit } from "react-icons/md";
import { FaPlus } from "react-icons/fa";
import { API_BASE } from '../../api/apiClient';

export default function Supplies() {
  const [searchParams] = useSearchParams();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [filterValues, setFilterValues] = useState({});
  const [isAddSupplyModalOpen, setIsAddSupplyModalOpen] = useState(false);
  const [isIssueSupplyModalOpen, setIsIssueSupplyModalOpen] = useState(false);
  const [isIssuanceHistoryModalOpen, setIsIssuanceHistoryModalOpen] = useState(false);
  const [supplyToEdit, setSupplyToEdit] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [suppliesData, setSuppliesData] = useState([]);
  const [suppliesError, setSuppliesError] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const [selectedSupplyID] = useState(searchParams.get('selected') ? parseInt(searchParams.get('selected')) : null);
  
  // Pagination state for mobile cards
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Toast notification state
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
  });

  // Fetch supplies from backend
  useEffect(() => {
    setSuppliesError(null);
    fetch(`${API_BASE}/supplies`, {
      headers: {
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      }
    })
      .then((res) => {
        if (!res.ok) {
          return res.json().then((err) => { 
            throw new Error(err?.error || `Failed to fetch supplies (${res.status})`); 
          });
        }
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) {
          setSuppliesData([]);
          setSuppliesError("Invalid response from server");
          return;
        }
        setSuppliesData(data);
      })
      .catch((err) => {
        console.error("Supplies fetch error:", err);
        setSuppliesData([]);
        setSuppliesError(err.message || "Failed to load supplies. Check that the server is running.");
      });
  }, [refreshTrigger]);

  // Get department info and role from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';
  const userRole = localStorage.getItem('userRole');
  
  // Role-based permissions - Property Viewer can only view, not edit/issue/add
  const canEditSupplies = userRole !== 'propertyViewer';

  // Get unique units and categories for filters
  const uniqueUnits = [...new Set(suppliesData.map(s => s.unit).filter(Boolean))];
  const uniqueCategories = [...new Set(suppliesData.map(s => s.category).filter(Boolean))];

  const filters = [
    {
      key: "unit",
      label: "Unit",
      options: uniqueUnits.map(u => ({ value: u, label: u })),
    },
    {
      key: "category",
      label: "Category",
      options: uniqueCategories.map(c => ({ value: c, label: c })),
    },
    {
      key: "quantity",
      label: "Quantity",
      type: "input",
      inputType: "number",
      placeholder: "Filter by quantity",
    },
  ];

  const columns = [
    { key: "category", label: "Category" },
    { key: "supplyDescription", label: "Supply Description" },
    { key: "quantity", label: "Quantity" },
    { key: "unit", label: "Unit" },
    ...(canEditSupplies ? [{
      key: "actions",
      label: "Actions",
      render: (_, row) => (
        <div className="flex gap-3">
          <button
            onClick={() => {
              setSupplyToEdit(row);
            }}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
            title="Edit"
          >
            <MdEdit size={20} />
          </button>
        </div>
      ),
    }] : []),
  ];

  // Client-side filtering
  const applyClientFilters = () => {
    let result = [...suppliesData];

    if (searchValue.trim()) {
      const q = searchValue.toLowerCase().trim();
      result = result.filter((r) => {
        const searchable = [
          r.supplyID,
          r.supplyDescription,
          r.category,
          r.unit,
          String(r.quantity),
        ].map((v) => String(v || "").toLowerCase());
        const fullText = searchable.join(" ");
        return fullText.includes(q);
      });
    }

    if (filterValues.unit) {
      result = result.filter((r) => r.unit === filterValues.unit);
    }

    if (filterValues.category) {
      result = result.filter((r) => r.category === filterValues.category);
    }

    if (filterValues.quantity) {
      const qty = parseInt(filterValues.quantity);
      if (!isNaN(qty)) {
        result = result.filter((r) => r.quantity === qty);
      }
    }

    return result;
  };

  // Pagination logic for mobile cards
  const filteredData = applyClientFilters();
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, filterValues]);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <SideNav isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full lg:ml-64 overflow-x-hidden">
        <div className="lg:hidden mb-4 flex justify-between items-center">
          <button onClick={() => setIsMenuOpen(true)}>
            <HiMenu className="text-3xl" />
          </button>
          <div className="flex flex-col items-center">
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">{departmentName} ({departmentCode})</p>
            )}
            <p className="text-xl font-semibold">SUPPLIES</p>
          </div>
          <Profile />
        </div>

        <div className="hidden lg:flex flex-row justify-between items-center mb-6">
          <div className="w-64 shrink-0">
            <DateTimeDisplay />
          </div>
          <div className="flex flex-col items-center">
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{departmentName} ({departmentCode})</p>
            )}
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">SUPPLIES</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search Supply ID, Description, Category, Unit"
          filters={filters}
          filterValues={filterValues}
          onFilterChange={(k, v) => setFilterValues((prev) => ({ ...prev, [k]: v }))}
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
            setFilterValues({});
            setVisibleColumns({});
            setResetKey((k) => k + 1);
          }}
        />

        {/* Desktop Table View */}
        <div className="hidden md:block">
          <Table
            data={applyClientFilters()}
            columns={columns}
            error={suppliesError}
            statusOptions={[]}
            rowKeyField="supplyID"
            initialSelectedRowID={selectedSupplyID}
            emptyMessage="No supplies found"
            fixedRightColumns={["actions"]}
            visibleColumns={visibleColumns}
            resetKey={resetKey}
          />
        </div>

        {/* Mobile Card View with Pagination */}
        <div className="md:hidden">
          {suppliesError ? (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {suppliesError}
            </div>
          ) : filteredData.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
              No supplies found
            </div>
          ) : (
            <>
              {/* Cards */}
              <div className="space-y-3">
                {paginatedData.map((supply) => (
                  <div
                    key={supply.supplyID}
                    className={`bg-white rounded-lg shadow-sm border transition-all ${
                      selectedSupplyID === supply.supplyID
                        ? 'border-red ring-2 ring-red ring-opacity-50'
                        : 'border-gray-200'
                    }`}
                  >
                    <div className="p-4">
                      {/* Header Row */}
                      <div className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                        <div>
                          <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">
                            {supply.category || 'Uncategorized'}
                          </div>
                          <h3 className="font-semibold text-gray-900">
                            {supply.supplyDescription}
                          </h3>
                        </div>
                        {canEditSupplies && (
                          <button
                            onClick={() => setSupplyToEdit(supply)}
                            className="text-red hover:text-redHover hover:bg-red-50 p-2 rounded-md transition flex-shrink-0"
                            title="Edit"
                          >
                            <MdEdit size={20} />
                          </button>
                        )}
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-500">Quantity:</span>
                          <div className="font-medium text-gray-900">{supply.quantity}</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Unit:</span>
                          <div className="font-medium text-gray-900">{supply.unit}</div>
                        </div>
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
                Showing {startIndex + 1}-{Math.min(endIndex, filteredData.length)} of {filteredData.length} supplies
              </div>
            </>
          )}
        </div>

        {/* Action Buttons - Desktop */}
        <div className="mt-6 hidden lg:flex flex-row justify-between items-center gap-4">
          <button
            onClick={() => {
              setIsIssuanceHistoryModalOpen(true);
            }}
            className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
          >
            Issuance History
          </button>
          {canEditSupplies && (
            <div className="flex gap-4">
              <button
                onClick={() => {
                  setIsIssueSupplyModalOpen(true);
                }}
                className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
              >
                Issue Supply
              </button>
              <button
                onClick={() => {
                  setIsAddSupplyModalOpen(true);
                }}
                className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
              >
                + Add Supply
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons - Mobile (without Add Supply) */}
        <div className="mt-6 lg:hidden flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
          <button
            onClick={() => {
              setIsIssuanceHistoryModalOpen(true);
            }}
            className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover text-center"
          >
            Issuance History
          </button>
          {canEditSupplies && (
            <button
              onClick={() => {
                setIsIssueSupplyModalOpen(true);
              }}
              className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover text-center"
            >
              Issue Supply
            </button>
          )}
        </div>

        {/* Mobile Floating Add Button */}
        {canEditSupplies && (
          <button
            onClick={() => {
              setIsAddSupplyModalOpen(true);
            }}
            className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
            title="Add Supply"
          >
            <FaPlus size={24} />
          </button>
        )}

        {isAddSupplyModalOpen && (
          <AddSupplyModal
            isOpen
            onClose={() => {
              setIsAddSupplyModalOpen(false);
            }}
            onSuccess={() => {
              setIsAddSupplyModalOpen(false);
              setRefreshTrigger((n) => n + 1);
            }}
            showToast={(message) => setToast({ isVisible: true, message })}
          />
        )}

        {supplyToEdit && (
          <EditSupplyModal
            isOpen
            supply={supplyToEdit}
            onClose={() => {
              setSupplyToEdit(null);
            }}
            onSuccess={() => {
              setSupplyToEdit(null);
              setRefreshTrigger((n) => n + 1);
            }}
            showToast={(message) => setToast({ isVisible: true, message })}
          />
        )}

        {isIssueSupplyModalOpen && (
          <IssueSupplyModal
            isOpen
            onClose={() => {
              setIsIssueSupplyModalOpen(false);
            }}
            onSuccess={() => {
              setIsIssueSupplyModalOpen(false);
              setRefreshTrigger((n) => n + 1);
            }}
            showToast={(message) => setToast({ isVisible: true, message })}
          />
        )}

        {isIssuanceHistoryModalOpen && (
          <IssuanceHistoryModal
            isOpen
            onClose={() => {
              setIsIssuanceHistoryModalOpen(false);
            }}
          />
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
