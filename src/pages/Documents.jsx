import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SideNav from "../components/SideNav";
import DateTimeDisplay from "../components/DateTimeDisplay";
import Profile from "../components/Profile";
import SearchSection from "../components/SearchSection";
import TableWithSidebar from "../components/TableWithSidebar";
import AddDocumentModal from "../components/AddDocumentModal";
import VersionHistoryModal from "../components/VersionHistoryModalSimple";
import Toast from "../components/Toast";
import { HiMenu } from "react-icons/hi";
import { FaEye, FaTable, FaArchive, FaHistory, FaPlus } from "react-icons/fa";
import { MdEdit } from "react-icons/md";
import { TbLayoutSidebarRightCollapseFilled } from "react-icons/tb";
import { API_BASE } from '../api/apiClient';

export default function Documents() {
  const [searchParams] = useSearchParams();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [filterValues, setFilterValues] = useState({});
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [viewMode, setViewMode] = useState("table");
  const [isAddDocumentModalOpen, setIsAddDocumentModalOpen] = useState(false);
  const [documentToEdit, setDocumentToEdit] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [documentsData, setDocumentsData] = useState([]);
  const [selectedDocumentID, setSelectedDocumentID] = useState(searchParams.get('selected') || null);

  const [documentsError, setDocumentsError] = useState(null);
  const [versionCounts, setVersionCounts] = useState({});
  const [documentTypes, setDocumentTypes] = useState([]);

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
  });

  // Toast notification state
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
  });

  // Version history modal state
  const [versionHistoryModal, setVersionHistoryModal] = useState({
    isOpen: false,
    itemID: null,
    itemType: 'document'
  });

  // Initialize search value and status filter from URL parameters
  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchValue(searchParam);
    }
    
    const statusParam = searchParams.get('status');
    if (statusParam) {
      setCurrentStatusFilter(statusParam);
    }
  }, [searchParams]);

  const getActorHeaders = () => {
    const actorUserID = localStorage.getItem("userID");
    return {
      "Content-Type": "application/json",
      "x-user-id": actorUserID || "",
    };
  };

 /* ---------------------------------------------------
   Fetch documents from backend
--------------------------------------------------- */
useEffect(() => {
  setDocumentsError(null);
  fetch(`${API_BASE}/documents`, {
    headers: {
      'x-user-role': localStorage.getItem('userRole') || '',
      'x-department-id': localStorage.getItem('departmentID') || '',
    }
  })
    .then((res) => {
      if (!res.ok) {
        return res.json().then((err) => { 
          throw new Error(err?.error || `Failed to fetch documents (${res.status})`); 
        });
      }
      return res.json();
    })
    .then((data) => {
      if (!Array.isArray(data)) {
        setDocumentsData([]);
        setDocumentsError("Invalid response from server");
        return;
      }
      const mapped = data.map((d) => ({
        docID: d.docID,
        nameSender: d.nameSender,
        receivedByUserID: d.receivedByUserID,
        receivedByName: d.receivedByName,
        dateReceived: d.dateReceived,
        datePassed: d.datePassed,
        docType: d.docType,
        subjects: d.subjects,
        docStatus: d.docStatus,
        docDescription: d.docDescription,
        referenCode: d.referenCode,
        filePath: d.filePath,
        fileUpload: d.fileUpload,
      }));
      setDocumentsData(mapped);

      // Extract unique document types from the data
      const uniqueTypes = [...new Set(mapped.map(d => d.docType).filter(Boolean))];
      setDocumentTypes(uniqueTypes.map(type => {
        // Add spaces before capital letters in camelCase (e.g., PropertyDocument -> Property Document)
        const formattedLabel = type
          .replace(/([A-Z])/g, ' $1') // Add space before capital letters
          .trim() // Remove leading space
          .split(' ') // Split into words
          .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()) // Capitalize each word
          .join(' '); // Join back together
        
        return {
          value: type,
          label: formattedLabel
        };
      }));

      // Fetch version counts for all documents
      mapped.forEach((doc) => {
        fetch(`${API_BASE}/api/versions/documents/${doc.docID}`)
          .then((res) => res.json())
          .then((result) => {
            if (result.success && result.versions) {
              setVersionCounts((prev) => ({
                ...prev,
                [doc.docID]: result.versions.length
              }));
            }
          })
          .catch((err) => {
            console.error(`Failed to fetch version count for ${doc.docID}:`, err);
          });
      });
    })
    .catch((err) => {
      console.error("Documents fetch error:", err);
      setDocumentsData([]);
      setDocumentsError(err.message || "Failed to load documents. Check that the server is running on port 5001.");
    });
}, [refreshTrigger]);

  const filters = [
    {
      key: "docType",
      label: "Document Type",
      type: "searchableSelect",
      options: documentTypes,
      placeholder: "Search or select document type...",
    },
  ];

  const statusOptions = ["All", "Ongoing", "Completed", "For Archival", "Archived"];
  const [currentStatusFilter, setCurrentStatusFilter] = useState("All");

  const handleDocumentRowClick = (row) => {
    // If in table view, switch to sidebar view
    if (viewMode === "table") {
      setViewMode("sidebar");
    }
  };

  const handleArchiveDocument = (docID, subject) => {
    setConfirmModal({
      isOpen: true,
      title: 'Archive Document',
      message: `Are you sure you want to archive "${subject || docID}"?`,
      confirmText: 'Archive',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_BASE}/documents/${docID}/archive`, {
            method: 'PUT',
            headers: getActorHeaders(),
          });

          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || 'Failed to archive document');
          }

          // Refresh document list
          setRefreshTrigger((n) => n + 1);

          setToast({
            isVisible: true,
            message: `"${subject || docID}" has been archived`,
          });
        } catch (err) {
          console.error('Error archiving document:', err);
          alert(`Error: ${err.message}`);
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Ongoing":
        return "bg-yellow text-yellowDark";
      case "Completed":
        return "bg-green text-greenDark";
      case "For Archival":
        return "bg-orange text-orangeDark";
      case "Archived":
        return "bg-red text-redDark";
      default:
        return "bg-gray-200 text-gray-800";
    }
  };

  /* ---------------------------------------------------
     Table columns (MATCH DATABASE EXACTLY)
  --------------------------------------------------- */
  const columns = [
    { key: "docID", label: "Document ID" },
    { 
      key: "referenCode", 
      label: "Reference Code",
      render: (value) => value || "—"
    },
    { key: "subjects", label: "Subject" },
    { 
      key: "docType", 
      label: "Document Type",
      render: (value) => {
        if (!value) return "—";
        // Add spaces before capital letters in camelCase (e.g., PropertyDocument -> Property Document)
        const formatted = value
          .replace(/([A-Z])/g, ' $1')
          .trim()
          .split(' ')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
          .join(' ');
        return formatted;
      }
    },
    { key: "nameSender", label: "Sender Name" },
    { key: "receivedByName", label: "Received By", render: (v, row) => v?.trim() || row.receivedByUserID || "—" },
    { 
      key: "docDescription", 
      label: "Description",
      render: (value, row, context) => (
        <span 
          className={context === "sidebar" ? "block break-words whitespace-normal" : "truncate max-w-xs block"} 
          title={value || ""}
        >
          {value || "—"}
        </span>
      )
    },
    { 
      key: "docStatus", 
      label: "Status",
      render: (value) => (
        <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${getStatusColor(value)}`}>
          {value || "—"}
        </span>
      )
    },
    { 
      key: "datePassed", 
      label: "Document Date",
      render: (value) => value ? new Date(value).toLocaleDateString() : "—"
    },
    { 
      key: "dateReceived", 
      label: "Date Received",
      render: (value) => value ? new Date(value).toLocaleDateString() : "—"
    },
    {
      key: "actions",
      label: "Actions",
      render: (_, row) => (
        <div className="flex gap-3">
          <button
            onClick={() => {
              const fileUrl = row.filePath
                ? `${API_BASE}${row.filePath.startsWith('/') ? row.filePath : `/storage/documents/${row.filePath}`}`
                : null;
              if (fileUrl) {
                window.open(fileUrl, '_blank');
              }
            }}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
            title="View"
          >
            <FaEye size={20} />
          </button>
          {canEditDocuments && row.docStatus !== "Archived" && (
            <>
              <button
                onClick={() => {
                  const fresh = documentsData.find(d => d.docID === row.docID) || row;
                  setDocumentToEdit(fresh);
                  setIsAddDocumentModalOpen(true);
                }}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                title="Edit"
              >
                <MdEdit size={20} />
              </button>
              <button
                onClick={() => {
                  setVersionHistoryModal({
                    isOpen: true,
                    itemID: row.docID,
                    itemType: 'document'
                  });
                }}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                title={
                  versionCounts[row.docID] >= 2
                    ? `View History (${versionCounts[row.docID]} Versions)`
                    : "View History"
                }
              >
                <FaHistory size={20} />
              </button>
              {row.docStatus === 'For Archival' && (
                <button
                  onClick={() => handleArchiveDocument(row.docID, row.subjects)}
                  className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                  title="Archive"
                >
                  <FaArchive size={20} />
                </button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  /* ---------------------------------------------------
     Client-side filtering
  --------------------------------------------------- */
  const applyClientFilters = () => {
    let result = [...documentsData];

    if (searchValue.trim()) {
      const q = searchValue.toLowerCase().trim();
      const terms = q.split(/\s+/);
      result = result.filter((r) => {
        const searchable = [
          r.docID,
          r.referenCode,
          r.subjects,
          r.nameSender,
          r.receivedByName,
          r.docDescription,
        ].map((v) => String(v || "").toLowerCase());
        const fullText = searchable.join(" ");
        return terms.every((term) => fullText.includes(term));
      });
    }

    if (dateRange.start) {
      result = result.filter((r) => {
        if (!r.datePassed) return false;
        // Extract date portion accounting for timezone
        const d = new Date(r.datePassed);
        const docDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return docDate >= dateRange.start;
      });
    }
    if (dateRange.end) {
      result = result.filter((r) => {
        if (!r.datePassed) return false;
        const d = new Date(r.datePassed);
        const docDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return docDate <= dateRange.end;
      });
    }

    if (currentStatusFilter !== "All") {
      result = result.filter((r) => r.docStatus === currentStatusFilter);
    } else {
      // Exclude archived documents from "All" tab
      result = result.filter((r) => r.docStatus !== "Archived");
    }

    if (filterValues.docType) {
      result = result.filter((r) => r.docType === filterValues.docType);
    }

    return result;
  };

  // Get department info from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';
  const currentUserRole = localStorage.getItem('userRole');
  
  // Role-based permissions
  const canEditDocuments = currentUserRole === 'superadmin' || currentUserRole === 'admin' || currentUserRole === 'documentManager';
  const canViewActions = canEditDocuments; // Only managers and admins can see action buttons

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
            <p className="text-xl font-semibold">DOCUMENTS</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">DOCUMENTS</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search Document ID, Reference, Subject, Sender, Received By"
          filters={filters}
          filterValues={filterValues}
          onFilterChange={(k, v) => setFilterValues((prev) => ({ ...prev, [k]: v }))}
          showDateRange
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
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
            setDateRange({ start: "", end: "" });
            setCurrentStatusFilter("All");
            setVisibleColumns({});
            setResetKey((k) => k + 1);
          }}
        />

        <TableWithSidebar
          data={applyClientFilters()}
          columns={columns}
          error={documentsError}
          statusOptions={statusOptions}
          statusField="docStatus"
          currentStatusFilter={currentStatusFilter}
          onStatusFilterChange={setCurrentStatusFilter}
          rowKeyField="docID"
          emptyMessage="No documents found"
          fixedRightColumns={["actions"]}
          viewMode={viewMode}
          visibleColumns={visibleColumns}
          resetKey={resetKey}
          initialSelectedRowID={selectedDocumentID}
          onRowClick={handleDocumentRowClick}
          sidebarActions={(row) => (
            <div className="flex gap-3">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const fileUrl = row.filePath 
                    ? `${API_BASE}${row.filePath.startsWith('/') ? row.filePath : `/storage/documents/${row.filePath}`}`
                    : null;
                  if (fileUrl) {
                    window.open(fileUrl, '_blank');
                  }
                }}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                title="View"
              >
                <FaEye size={20} />
              </button>
              {canEditDocuments && row.docStatus !== "Archived" && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const fresh = documentsData.find(d => d.docID === row.docID) || row;
                      setDocumentToEdit(fresh);
                      setIsAddDocumentModalOpen(true);
                    }}
                    className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                    title="Edit"
                  >
                    <MdEdit size={20} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setVersionHistoryModal({
                        isOpen: true,
                        itemID: row.docID,
                        itemType: 'document'
                      });
                    }}
                    className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                    title={
                      versionCounts[row.docID] >= 2
                        ? `View History (${versionCounts[row.docID]} Versions)`
                        : "View History"
                    }
                  >
                    <FaHistory size={20} />
                  </button>
                  {row.docStatus === 'For Archival' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleArchiveDocument(row.docID, row.subjects);
                      }}
                      className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                      title="Archive"
                    >
                      <FaArchive size={20} />
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          viewToggleButtons={
            <>
              <button 
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-md transition cursor-pointer ${
                  viewMode === "table"
                    ? "bg-main text-white"
                    : "border-2 border-gray-200 text-main hover:bg-gray-200"
                }`}
                title="Table View"
              >
                <FaTable size={18} />
              </button>
              <button 
                onClick={() => setViewMode("sidebar")}
                className={`p-2 rounded-md transition cursor-pointer ${
                  viewMode === "sidebar"
                    ? "bg-main text-white"
                    : "border-2 border-gray-200 text-main hover:bg-gray-200"
                }`}
                title="Sidebar View"
              >
                <TbLayoutSidebarRightCollapseFilled size={18} />
              </button>
            </>
          }
        />

        {canEditDocuments && (
          <>
            {/* Desktop Add Button */}
            <div className="mt-6 ml-auto w-max hidden lg:block">
              <button
                onClick={() => {
                  setDocumentToEdit(null);
                  setIsAddDocumentModalOpen(true);
                }}
                className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover"
              >
                + Add Document
              </button>
            </div>

            {/* Mobile Floating Add Button */}
            <button
              onClick={() => {
                setDocumentToEdit(null);
                setIsAddDocumentModalOpen(true);
              }}
              className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
              title="Add Document"
            >
              <FaPlus size={24} />
            </button>
          </>
        )}

        {isAddDocumentModalOpen && (
          <AddDocumentModal
            isOpen
            onClose={() => {
              setIsAddDocumentModalOpen(false);
              setDocumentToEdit(null);
            }}
            onSuccess={() => {
              setIsAddDocumentModalOpen(false);
              setDocumentToEdit(null);
              setRefreshTrigger((n) => n + 1);
            }}
            showToast={(message) => setToast({ isVisible: true, message })}
            documentToEdit={documentToEdit}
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
                  className="px-6 py-3 rounded-lg font-semibold uppercase tracking-wide transition cursor-pointer bg-red text-white hover:bg-redHover"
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

        {/* Version History Modal */}
        <VersionHistoryModal
          isOpen={versionHistoryModal.isOpen}
          onClose={() => setVersionHistoryModal({ isOpen: false, itemID: null, itemType: 'document' })}
          itemID={versionHistoryModal.itemID}
          itemType={versionHistoryModal.itemType}
        />
      </main>
    </div>
  );
}
