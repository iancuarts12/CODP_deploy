import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SideNav from "../components/SideNav";
import DateTimeDisplay from "../components/DateTimeDisplay";
import Profile from "../components/Profile";
import SearchSection from "../components/SearchSection";
import TableWithSidebar from "../components/TableWithSidebar";
import AddPropertiesModal from "../components/AddPropertiesModal";
import EditICSModal from "../components/EditICSModal";
import TransferICSModal from "../components/TransferICSModal";
import ICSVersionHistoryModal from "../components/ICSVersionHistoryModal";
import TransferPropertyModal from "../components/TransferPropertyModal";
import VersionHistoryModal from "../components/VersionHistoryModalSimple";
import Toast from "../components/Toast";
import { HiMenu } from "react-icons/hi";
import { MdEdit } from "react-icons/md";
import { FaTable, FaEye, FaArchive, FaExchangeAlt, FaHistory, FaPlus } from "react-icons/fa";
import { TbLayoutSidebarRightCollapseFilled } from "react-icons/tb";
import { API_BASE } from '../api/apiClient';

export default function Properties() {
  const [searchParams] = useSearchParams();
  const formatCurrency = (value) => {
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) return "";
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("PAR"); // New state for tab switching
  const [searchValue, setSearchValue] = useState("");
  const [selectedICSID, setSelectedICSID] = useState(null);
  
  // Role-based permissions
  const currentUserRole = localStorage.getItem('userRole');
  const canEditProperties = currentUserRole === 'superadmin' || currentUserRole === 'admin' || currentUserRole === 'propertyCustodian';
  const [filterValues, setFilterValues] = useState({});
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [viewMode, setViewMode] = useState("table");
  const [isAddPropertiesModalOpen, setIsAddPropertiesModalOpen] = useState(false);
  const [initialDocType, setInitialDocType] = useState("PAR"); // Track which type to add
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [propertyToEdit, setPropertyToEdit] = useState(null);
  const [propertyToTransfer, setPropertyToTransfer] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const [propertiesData, setPropertiesData] = useState([]);
  const [selectedPropertyID, setSelectedPropertyID] = useState(searchParams.get('selected') || null);
  const [currentStatusFilter, setCurrentStatusFilter] = useState(searchParams.get('status') || 'All');
  const [propertiesError, setPropertiesError] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [versionCounts, setVersionCounts] = useState({});

  // ICS state
  const [icsData, setIcsData] = useState([]);
  const [icsError, setIcsError] = useState(null);
  const [icsSearchValue, setIcsSearchValue] = useState("");
  const [icsFilterValues, setIcsFilterValues] = useState({});
  const [icsViewMode, setIcsViewMode] = useState("table");
  const [icsToEdit, setIcsToEdit] = useState(null);
  const [isEditICSModalOpen, setIsEditICSModalOpen] = useState(false);
  const [icsToTransfer, setIcsToTransfer] = useState(null);
  const [isTransferICSModalOpen, setIsTransferICSModalOpen] = useState(false);
  const [icsHistoryID, setIcsHistoryID] = useState(null);
  const [isICSHistoryModalOpen, setIsICSHistoryModalOpen] = useState(false);
  const [currentICSStatusFilter, setCurrentICSStatusFilter] = useState('All');
  const [icsVisibleColumns, setIcsVisibleColumns] = useState({});
  const [icsResetKey, setIcsResetKey] = useState(0);
  const [employees, setEmployees] = useState([]);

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
    itemType: 'property'
  });

  // Initialize search value and selected item from URL parameters
  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchValue(searchParam);
    }
    
    const selectedParam = searchParams.get('selected');
    if (selectedParam) {
      // Check if it's an ICS ID (starts with 'ICS-') or a PAR property ID
      if (selectedParam.startsWith('ICS-')) {
        setActiveTab('ICS');
        setSelectedICSID(selectedParam);
        setSelectedPropertyID(null);
      } else {
        setActiveTab('PAR');
        setSelectedPropertyID(selectedParam);
        setSelectedICSID(null);
      }
    }

    const statusParam = searchParams.get('status');
    if (statusParam) {
      if (selectedParam && selectedParam.startsWith('ICS-')) {
        setCurrentICSStatusFilter(statusParam);
      } else {
        setCurrentStatusFilter(statusParam);
      }
    }
  }, [searchParams]);

  const getActorHeaders = () => {
    const actorUserID = localStorage.getItem("userID");
    return {
      "Content-Type": "application/json",
      "x-user-id": actorUserID || "",
    };
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const filters = [
    {
      key: "endUser",
      label: "End User",
      type: "searchableSelect",
      options: employees,
      placeholder: "Search or select end user...",
    },
    {
      key: "estimatedUseLife",
      label: "Estimated Use Life",
      type: "input",
      inputType: "number",
      placeholder: "Enter years",
    },
  ];

  const handleFilterChange = (key, value) => {
    setFilterValues((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Table status tabs
  const statusOptions = ["All", "Serviceable", "For Repair", "Unserviceable", "Condemned"];

  const handleCondemnICS = (id, name) => {
    setConfirmModal({
      isOpen: true,
      title: 'Condemn ICS Record',
      message: `Are you sure you want to condemn "${name || `ICS #${id}`}"?`,
      confirmText: 'Condemn',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          const res = await fetch(`${API_BASE}/ics/${id}/condemn`, {
            method: 'PUT',
            headers: getActorHeaders(),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error || 'Failed to condemn ICS record');
          setRefreshTrigger((n) => n + 1);
          setToast({ isVisible: true, message: `${name || `ICS #${id}`} has been condemned` });
        } catch (err) {
          alert(`Error: ${err.message}`);
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // ICS columns
  const icsColumns = [
    { key: "icsID", label: "ICS ID", className: "text-sm text-gray-900" },
    { key: "inventoryItemNumber", label: "Inventory Item No.", className: "text-sm text-gray-900" },
    { key: "propertyName", label: "Property Name", className: "text-sm text-gray-900" },
    { key: "descriptions", label: "Description", className: "text-sm text-gray-700", render: (v, row, context) => (
      <span className={context === "sidebar" ? "block break-words whitespace-normal" : "truncate max-w-xs block"} title={v || ""}>
        {v || "—"}
      </span>
    )},
    { key: "status", label: "Status", className: "text-sm", render: (v) => {
      const colors = { Serviceable: "bg-green text-greenDark", Unserviceable: "bg-orange text-orangeDark", "For Repair": "bg-yellow text-yellowDark", Condemned: "bg-red text-redDark" };
      return <span className={`px-2 py-1 rounded-full text-xs font-semibold uppercase ${colors[v] || "bg-gray-200 text-gray-700"}`}>{v || "—"}</span>;
    }},
    { key: "quantity", label: "Quantity", className: "text-sm" },
    { key: "unit", label: "Unit", className: "text-sm" },
    { key: "unitCost", label: "Unit Cost", className: "text-sm", render: (v) => formatCurrency(v) },
    { key: "totalCost", label: "Total Cost", className: "text-sm", render: (v) => formatCurrency(v) },
    { key: "estimatedUsefulLife", label: "Est. Useful Life", className: "text-sm", render: (v) => v ? `${v} year(s)` : "—" },
    { key: "endUser", label: "End User", className: "text-sm text-gray-900", render: (v) => v || "—" },
    { key: "actions", label: "Actions", className: "text-sm", render: (_, row) => (
      <div className="flex gap-3">
        <button onClick={() => { const fileUrl = row.filetype ? `${API_BASE}${row.filetype}` : null; if (fileUrl) window.open(fileUrl, '_blank'); }}
          className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="View">
          <FaEye size={20} />
        </button>
        {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
          <button onClick={() => { setIcsToEdit(row); setIsEditICSModalOpen(true); }}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Edit">
            <MdEdit size={20} />
          </button>
        )}
        <button onClick={() => { setIcsHistoryID(row.id); setIsICSHistoryModalOpen(true); }}
          className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Version History">
          <FaHistory size={20} />
        </button>
        {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
          <button onClick={() => { setIcsToTransfer(row); setIsTransferICSModalOpen(true); }}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Transfer">
            <FaExchangeAlt size={20} />
          </button>
        )}
        {row.status === 'Unserviceable' && (
          <button onClick={() => handleCondemnICS(row.id, row.propertyName)}
            className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Condemn">
            <FaArchive size={20} />
          </button>
        )}
      </div>
    )},
  ];

  const handlePropertyRowClick = () => {
    // If in table view, switch to sidebar view
    if (viewMode === "table") {
      setViewMode("sidebar");
    }
  };

  const handleCondemnProperty = (propertyID, propertyName) => {
    setConfirmModal({
      isOpen: true,
      title: 'Condemn Property',
      message: `Are you sure you want to condemn "${propertyName || propertyID}"?`,
      confirmText: 'Condemn',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_BASE}/properties/${propertyID}/condemn`, {
            method: 'PUT',
            headers: getActorHeaders(),
          });

          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || 'Failed to condemn property');
          }

          // Refresh property list
          setRefreshTrigger((n) => n + 1);

          setToast({
            isVisible: true,
            message: `"${propertyName || propertyID}" has been condemned`,
          });
        } catch (err) {
          console.error('Error condemning property:', err);
          alert(`Error: ${err.message}`);
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // Status color mapping (same style as Documents page)
  const getStatusColor = (status) => {
    switch (status) {
      case "Serviceable":
        return "bg-green text-greenDark";
      case "Unserviceable":
        return "bg-orange text-orangeDark";
      case "For Repair":
        return "bg-yellow text-yellowDark";
      case "Condemned":
        return "bg-red text-redDark";
      default:
        return "bg-gray-200 text-gray-800";
    }
  };

  // Table columns
  const columns = [
    { key: "propertyID", label: "Property ID", className: "text-sm text-gray-900" },
    { key: "parNo", label: "PAR NO.", className: "text-sm text-gray-900" },
    { key: "propertyName", label: "Property Name", className: "text-sm text-gray-900" },
    { 
      key: "description", 
      label: "Description", 
      className: "text-sm text-gray-700",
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
      key: "status",
      label: "Status",
      className: "text-sm",
      render: (value) => (
        <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${getStatusColor(value)}`}>
          {value || "—"}
        </span>
      ),
    },
    { key: "unit", label: "Unit", className: "text-sm" },
    { key: "quantity", label: "Quantity", className: "text-sm" },
    { key: "unitCost", label: "Unit Cost", className: "text-sm", render: (value) => formatCurrency(value) },
    { key: "supplier", label: "Supplier", className: "text-sm text-gray-900" },
    { key: "dateAcquired", label: "Date Acquired", className: "text-sm", render: (value) => value ? new Date(value).toLocaleDateString() : "—" },
    { key: "serialNo", label: "Serial No.", className: "text-sm" },
    { key: "poNo", label: "P.O. No.", className: "text-sm" },
    { key: "invoiceNo", label: "Invoice No.", className: "text-sm" },
    { key: "estUsageLife", label: "Est. Usage Life", className: "text-sm", render: (value) => (value != null && value !== "" ? `${value} years` : "") },
    { key: "endUser", label: "End User", className: "text-sm text-gray-900" },
    { key: "actions", label: "Actions", className: "text-sm", render: (_, row) => (
      <div className="flex gap-3">
        <button
          onClick={() => {
            const fileUrl = row.filePath
              ? `${API_BASE}${row.filePath.startsWith('/') ? row.filePath : `/storage/properties/${row.filePath}`}`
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
        {canEditProperties && row.status !== "Condemned" && (
          <>
            {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
              <button onClick={() => { setPropertyToEdit(row); setIsAddPropertiesModalOpen(true); }}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Edit">
                <MdEdit size={20} />
              </button>
            )}
            <button
              onClick={() => { setVersionHistoryModal({ isOpen: true, itemID: row.propertyID, itemType: 'property' }); }}
              className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
              title={versionCounts[row.propertyID] >= 2 ? `View History (${versionCounts[row.propertyID]} Versions)` : "View History"}>
              <FaHistory size={20} />
            </button>
            {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
              <button onClick={() => { setPropertyToTransfer(row); setIsTransferModalOpen(true); }}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Transfer">
                <FaExchangeAlt size={20} />
              </button>
            )}
            {row.status === 'Unserviceable' && (
              <button onClick={() => handleCondemnProperty(row.propertyID, row.propertyName)}
                className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Condemn">
                <FaArchive size={20} />
              </button>
            )}
          </>
        )}
      </div>
    ) }
  ];

  useEffect(() => {
    setPropertiesError(null);
    fetch(`${API_BASE}/properties`, {
      headers: {
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      }
    })
      .then((res) => {
        if (!res.ok) {
          return res.json().then((err) => {
            throw new Error(err?.error || `Failed to fetch properties (${res.status})`);
          });
        }
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) {
          setPropertiesData([]);
          setPropertiesError("Invalid response from server");
          return;
        }
        const mapped = data.map((p) => ({
          propertyID: p.propertyID,
          parNo: p.parNo,
          propertyName: p.propertyName,
          description: p.description,
          status: p.status,
          unit: p.unit,
          unitCost: p.unitCost,
          supplier: p.supplier,
          dateAcquired: p.dateAcquired,
          serialNo: p.serialNo,
          poNo: p.poNo,
          invoiceNo: p.invoiceNo,
          estUsageLife: p.estUsageLife,
          endUser: p.endUser,
          endUserID: p.endUserID,
          filePath: p.filePath,
          fileUpload: p.fileUpload,
          quantity: p.quantity ?? 1,
        }));
        setPropertiesData(mapped);

        // Fetch version counts for all properties
        mapped.forEach((property) => {
          fetch(`${API_BASE}/api/versions/properties/${property.propertyID}`)
            .then((res) => res.json())
            .then((result) => {
              if (result.success && result.versions) {
                setVersionCounts((prev) => ({
                  ...prev,
                  [property.propertyID]: result.versions.length
                }));
              }
            })
            .catch((err) => {
              console.error(`Failed to fetch version count for ${property.propertyID}:`, err);
            });
        });
      })
      .catch((err) => {
        console.error("Properties fetch error:", err);
        setPropertiesData([]);
        setPropertiesError(err.message || "Failed to load properties. Check that the server is running on port 5001.");
      });
  }, [refreshTrigger]);

  // Fetch ICS records
  useEffect(() => {
    setIcsError(null);
    fetch(`${API_BASE}/ics`, {
      headers: {
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      }
    })
      .then((res) => res.ok ? res.json() : res.json().then((e) => { throw new Error(e?.error || 'Failed to fetch ICS'); }))
      .then((data) => {
        if (!Array.isArray(data)) { setIcsData([]); return; }
        setIcsData(data.map((r) => ({
          id: r.id,
          icsID: r.icsID,
          versionNumber: r.versionNumber,
          propertyName: r.propertyName,
          status: r.status,
          endUser: r.endUser || null,
          endUserInternalID: r.endUserInternalID || null,
          endUserPosition: r.endUserPosition || null,
          quantity: r.quantity,
          unit: r.unit,
          unitCost: r.unitCost,
          totalCost: r.totalCost,
          descriptions: r.descriptions,
          inventoryItemNumber: r.inventoryItemNumber,
          estimatedUsefulLife: r.estimatedUsefulLife,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          filetype: r.filetype,
          filePath: r.filetype,
        })));
      })
      .catch((err) => { console.error("ICS fetch error:", err); setIcsData([]); setIcsError(err.message); });
  }, [refreshTrigger]);

  // Fetch employees for End User dropdown (department filtered)
  useEffect(() => {
    const departmentID = localStorage.getItem('departmentID');
    const userRole = localStorage.getItem('userRole');
    
    // Build query params - always filter by department for ICS context
    const queryParams = new URLSearchParams();
    if (departmentID) {
      queryParams.append('departmentID', departmentID);
    }
    
    const url = `${API_BASE}/employees${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    
    fetch(url, {
      headers: {
        'x-user-role': userRole || '',
        'x-department-id': departmentID || '',
      }
    })
      .then((res) => res.ok ? res.json() : Promise.reject('Failed to fetch employees'))
      .then((data) => {
        if (Array.isArray(data)) {
          setEmployees(data.map((emp) => ({
            value: `${emp.firstName} ${emp.lastName}`.trim(),
            label: `${emp.firstName} ${emp.lastName}`.trim(),
          })));
        }
      })
      .catch((err) => console.error('Error fetching employees:', err));
  }, []);

  // Apply client-side filters for properties
  const applyClientFilters = () => {
    let result = [...propertiesData];

    if (searchValue && String(searchValue).trim() !== "") {
      const q = String(searchValue).toLowerCase();
      result = result.filter((r) => {
        return [r.propertyID, r.parNo, r.propertyName, r.description, r.serialNo, r.poNo, r.invoiceNo, r.endUser].some((v) =>
          String(v || "").toLowerCase().includes(q)
        );
      });
    }

    // Date range filter applied to dateAcquired
    if (dateRange.start) {
      result = result.filter((r) => {
        if (!r.dateAcquired) return false;
        // Extract date portion accounting for timezone
        const d = new Date(r.dateAcquired);
        const propDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return propDate >= dateRange.start;
      });
    }
    if (dateRange.end) {
      result = result.filter((r) => {
        if (!r.dateAcquired) return false;
        const d = new Date(r.dateAcquired);
        const propDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return propDate <= dateRange.end;
      });
    }

    // Status tab filter — "All" excludes Condemned
    if (!currentStatusFilter || currentStatusFilter === "All") {
      result = result.filter((r) => r.status !== "Condemned");
    } else {
      result = result.filter((r) => r.status === currentStatusFilter);
    }

    // End User filter
    if (filterValues.endUser) {
      result = result.filter((r) => r.endUser === filterValues.endUser);
    }

    // Estimated Use Life filter
    if (filterValues.estimatedUseLife) {
      result = result.filter((r) => String(r.estUsageLife || r.estimatedUseLife || "").includes(String(filterValues.estimatedUseLife)));
    }

    return result;
  };

  // Get department info from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Side Navigation */}
      <SideNav isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full lg:ml-64 overflow-x-hidden">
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
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">PROPERTIES</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">PROPERTIES</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        {/* Toggle Buttons - Mobile (above table) */}
        <div className="lg:hidden mb-4 flex gap-2">
          <button
            onClick={() => setActiveTab("PAR")}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "PAR"
                ? "bg-red text-white hover:bg-redHover"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            PAR Properties
          </button>
          <button
            onClick={() => setActiveTab("ICS")}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "ICS"
                ? "bg-red text-white hover:bg-redHover"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            ICS Properties
          </button>
        </div>

        {/* PAR Properties Content */}
        {activeTab === "PAR" && (
          <>
          <SearchSection
            searchValue={searchValue}
            onSearchChange={setSearchValue}
            searchPlaceholder="Search Property ID, PAR No., Name, Serial No., PO No., Invoice No., End User..."
            filters={filters}
            filterValues={filterValues}
            onFilterChange={handleFilterChange}
            showDateRange={true}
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

          {/* PAR Properties Table */}
          <TableWithSidebar
            data={applyClientFilters()}
            columns={columns}
            error={propertiesError}
            statusOptions={statusOptions}
            statusField="status"
            currentStatusFilter={currentStatusFilter}
            onStatusFilterChange={setCurrentStatusFilter}
            rowKeyField="propertyID"
            emptyMessage="No PAR properties found"
            fixedRightColumns={["actions"]}
            noCompress={true}
            viewMode={viewMode}
            visibleColumns={visibleColumns}
            resetKey={resetKey}
            initialSelectedRowID={selectedPropertyID}
            onRowClick={handlePropertyRowClick}
            sidebarActions={(row) => (
              <div className="flex gap-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const fileUrl = row.filePath
                      ? `${API_BASE}${row.filePath.startsWith('/') ? row.filePath : `/storage/properties/${row.filePath}`}`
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
                <button
                  onClick={(e) => { e.stopPropagation(); if (row.status !== 'Condemned' && row.status !== 'Unserviceable') { setPropertyToEdit(row); setIsAddPropertiesModalOpen(true); } }}
                  className={`rounded-md transition ${row.status === 'Condemned' || row.status === 'Unserviceable' ? 'hidden' : 'text-red hover:text-redHover hover:bg-red-50 cursor-pointer'}`}
                  title="Edit">
                  <MdEdit size={20} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setVersionHistoryModal({ isOpen: true, itemID: row.propertyID, itemType: 'property' }); }}
                  className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer"
                  title={versionCounts[row.propertyID] >= 2 ? `View History (${versionCounts[row.propertyID]} Versions)` : "View History"}>
                  <FaHistory size={20} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); if (row.status !== 'Condemned' && row.status !== 'Unserviceable') { setPropertyToTransfer(row); setIsTransferModalOpen(true); } }}
                  className={`rounded-md transition ${row.status === 'Condemned' || row.status === 'Unserviceable' ? 'hidden' : 'text-red hover:text-redHover hover:bg-red-50 cursor-pointer'}`}
                  title="Transfer">
                  <FaExchangeAlt size={20} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleCondemnProperty(row.propertyID, row.propertyName); }}
                  className={`rounded-md transition ${row.status === 'Unserviceable' ? 'text-red hover:text-redHover hover:bg-red-50 cursor-pointer' : 'hidden'}`}
                  title="Condemn">
                  <FaArchive size={20} />
                </button>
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

          {/* Add Property Button - Desktop with Toggle */}
          <div className="mt-6 hidden lg:flex items-center gap-4">
            {/* Toggle Buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab("PAR")}
                className={`px-6 py-2 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === "PAR"
                    ? "bg-red text-white hover:bg-redHover"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                PAR Properties
              </button>
              <button
                onClick={() => setActiveTab("ICS")}
                className={`px-6 py-2 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === "ICS"
                    ? "bg-red text-white hover:bg-redHover"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                ICS Properties
              </button>
            </div>

            {/* Add Property Button */}
            <button
              onClick={() => { 
                setPropertyToEdit(null); 
                setInitialDocType("PAR");
                setIsAddPropertiesModalOpen(true); 
              }}
              className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover ml-auto"
            >
              + Add PAR Property
            </button>
          </div>

          {/* Mobile Floating Add Button for PAR */}
          <button
            onClick={() => { 
              setPropertyToEdit(null); 
              setInitialDocType("PAR");
              setIsAddPropertiesModalOpen(true); 
            }}
            className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
            title="Add PAR Property"
          >
            <FaPlus size={24} />
          </button>
          </>
        )}

          {/* ICS Properties Tab Content */}
          {activeTab === "ICS" && (
          <>
          <SearchSection
              searchValue={icsSearchValue}
              onSearchChange={setIcsSearchValue}
              searchPlaceholder="Search ICS ID, Property Name, Description, Inventory No..."
              filters={[
                {
                  key: "endUser",
                  label: "End User",
                  type: "searchableSelect",
                  options: employees,
                  placeholder: "Search or select end user...",
                },
                {
                  key: "estimatedUsefulLife",
                  label: "Est. Useful Life",
                  type: "input",
                  inputType: "number",
                  placeholder: "Enter years",
                },
              ]}
              filterValues={icsFilterValues}
              onFilterChange={(key, value) => setIcsFilterValues((prev) => ({ ...prev, [key]: value }))}
              columns={icsColumns}
              visibleColumns={icsVisibleColumns}
              onColumnVisibilityChange={(columnKey, isVisible) => {
                setIcsVisibleColumns((prev) => ({
                  ...prev,
                  [columnKey]: isVisible,
                }));
              }}
              onResetFilters={() => {
                setIcsSearchValue("");
                setIcsFilterValues({});
                setCurrentICSStatusFilter("All");
                setIcsVisibleColumns({});
                setIcsResetKey((k) => k + 1);
              }}
            />
            <TableWithSidebar
              data={icsData.filter((r) => {
                const q = icsSearchValue.toLowerCase().trim();
                if (q && ![r.icsID, r.descriptions, r.inventoryItemNumber, r.propertyName, r.endUser].some((v) => String(v || "").toLowerCase().includes(q))) return false;
                
                // End User filter
                if (icsFilterValues.endUser && r.endUser !== icsFilterValues.endUser) return false;
                
                // Estimated Useful Life filter
                if (icsFilterValues.estimatedUsefulLife && String(r.estimatedUsefulLife || "") !== icsFilterValues.estimatedUsefulLife) return false;
                
                // Status tab filter — "All" excludes Condemned
                if (!currentICSStatusFilter || currentICSStatusFilter === "All") return r.status !== "Condemned";
                return r.status === currentICSStatusFilter;
              })}
              columns={icsColumns}
              error={icsError}
              statusOptions={statusOptions}
              statusField="status"
              currentStatusFilter={currentICSStatusFilter}
              onStatusFilterChange={setCurrentICSStatusFilter}
              rowKeyField="icsID"
              emptyMessage="No ICS properties found"
              noCompress={true}
              fixedRightColumns={["actions"]}
              viewMode={icsViewMode}
              visibleColumns={icsVisibleColumns}
              resetKey={icsResetKey}
              initialSelectedRowID={selectedICSID}
              onRowClick={() => { if (icsViewMode === "table") setIcsViewMode("sidebar"); }}
              sidebarActions={(row) => (
                <div className="flex gap-2">
                  <button onClick={() => { const u = row.filetype ? `${API_BASE}${row.filetype}` : null; if (u) window.open(u, '_blank'); }}
                    className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="View">
                    <FaEye size={20} />
                  </button>
                  {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
                    <button onClick={() => { setIcsToEdit(row); setIsEditICSModalOpen(true); }}
                      className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Edit">
                      <MdEdit size={20} />
                    </button>
                  )}
                  <button onClick={() => { setIcsHistoryID(row.id); setIsICSHistoryModalOpen(true); }}
                    className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Version History">
                    <FaHistory size={20} />
                  </button>
                  {row.status !== 'Condemned' && row.status !== 'Unserviceable' && (
                    <button onClick={() => { setIcsToTransfer(row); setIsTransferICSModalOpen(true); }}
                      className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Transfer">
                      <FaExchangeAlt size={20} />
                    </button>
                  )}
                  {row.status === 'Unserviceable' && (
                    <button onClick={() => handleCondemnICS(row.id, row.propertyName)}
                      className="text-red hover:text-redHover hover:bg-red-50 rounded-md transition cursor-pointer" title="Condemn">
                      <FaArchive size={20} />
                    </button>
                  )}
                </div>
              )}
              viewToggleButtons={
                <>
                  <button onClick={() => setIcsViewMode("table")}
                    className={`p-2 rounded-md transition cursor-pointer ${icsViewMode === "table" ? "bg-main text-white" : "border-2 border-gray-200 text-main hover:bg-gray-200"}`}
                    title="Table View"><FaTable size={18} /></button>
                  <button onClick={() => setIcsViewMode("sidebar")}
                    className={`p-2 rounded-md transition cursor-pointer ${icsViewMode === "sidebar" ? "bg-main text-white" : "border-2 border-gray-200 text-main hover:bg-gray-200"}`}
                    title="Sidebar View"><TbLayoutSidebarRightCollapseFilled size={18} /></button>
                </>
              }
            />

          {/* Add ICS Button - Desktop with Toggle */}
          <div className="mt-6 hidden lg:flex items-center gap-4">
            {/* Toggle Buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab("PAR")}
                className={`px-6 py-2 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === "PAR"
                    ? "bg-red text-white hover:bg-redHover"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                PAR Properties
              </button>
              <button
                onClick={() => setActiveTab("ICS")}
                className={`px-6 py-2 rounded-lg font-medium transition cursor-pointer ${
                  activeTab === "ICS"
                    ? "bg-red text-white hover:bg-redHover"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                ICS Properties
              </button>
            </div>

            {/* Add ICS Button */}
            <button
              onClick={() => { 
                setIcsToEdit(null); 
                setInitialDocType("ICS");
                setIsAddPropertiesModalOpen(true); 
              }}
              className="px-6 py-2 bg-red text-white rounded-lg font-medium transition cursor-pointer hover:bg-redHover ml-auto"
            >
              + Add ICS Property
            </button>
          </div>

          {/* Mobile Floating Add Button for ICS */}
          <button
            onClick={() => { 
              setIcsToEdit(null); 
              setInitialDocType("ICS");
              setIsAddPropertiesModalOpen(true); 
            }}
            className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-red text-white rounded-full shadow-lg flex items-center justify-center transition cursor-pointer hover:bg-redHover hover:shadow-xl z-40"
            title="Add ICS Property"
          >
            <FaPlus size={24} />
          </button>
          </>
        )}

          {/* Add Properties Modal */}
          <AddPropertiesModal
            isOpen={isAddPropertiesModalOpen}
            onClose={() => { setIsAddPropertiesModalOpen(false); setPropertyToEdit(null); }}
            onSuccess={() => { setIsAddPropertiesModalOpen(false); setPropertyToEdit(null); setRefreshTrigger((n) => n + 1); }}
            showToast={(message) => setToast({ isVisible: true, message })}
            propertyToEdit={propertyToEdit}
            initialDocType={initialDocType}
          />

          {/* Edit ICS Modal */}
          {isEditICSModalOpen && icsToEdit && (
            <EditICSModal
              isOpen={isEditICSModalOpen}
              icsRecord={icsToEdit}
              onClose={() => { setIsEditICSModalOpen(false); setIcsToEdit(null); }}
              onSuccess={() => { setIsEditICSModalOpen(false); setIcsToEdit(null); setRefreshTrigger((n) => n + 1); }}
              showToast={(message) => setToast({ isVisible: true, message })}
            />
          )}

          {/* Transfer ICS Modal */}
          {isTransferICSModalOpen && icsToTransfer && (
            <TransferICSModal
              isOpen={isTransferICSModalOpen}
              icsRecord={icsToTransfer}
              onClose={() => { setIsTransferICSModalOpen(false); setIcsToTransfer(null); }}
              onSuccess={() => { setIsTransferICSModalOpen(false); setIcsToTransfer(null); setRefreshTrigger((n) => n + 1); }}
              showToast={(message) => setToast({ isVisible: true, message })}
            />
          )}

          {/* ICS Version History Modal */}
          {isICSHistoryModalOpen && (
            <ICSVersionHistoryModal
              isOpen={isICSHistoryModalOpen}
              icsID={icsHistoryID}
              onClose={() => { setIsICSHistoryModalOpen(false); setIcsHistoryID(null); }}
            />
          )}

          {/* Transfer Property Modal */}
          <TransferPropertyModal
            isOpen={isTransferModalOpen}
            onClose={() => {
              setIsTransferModalOpen(false);
              setPropertyToTransfer(null);
            }}
            onSuccess={() => {
              setIsTransferModalOpen(false);
              setPropertyToTransfer(null);
              setRefreshTrigger((n) => n + 1);
            }}
            showToast={(message) => setToast({ isVisible: true, message })}
            propertyToTransfer={propertyToTransfer}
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
            onClose={() => setVersionHistoryModal({ isOpen: false, itemID: null, itemType: 'property' })}
            itemID={versionHistoryModal.itemID}
            itemType={versionHistoryModal.itemType}
          />

      </main>
    </div>
  );
}

