import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import SideNav from "../../components/SideNav";
import DateTimeDisplay from "../../components/DateTimeDisplay";
import Profile from "../../components/Profile";
import SearchSection from "../../components/SearchSection";
import Table from "../../components/Table";
import PageLoader from "../../components/PageLoader";
import { HiMenu } from "react-icons/hi";
import { apiClient } from "../../api/apiClient";

export default function Logs() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [filterValues, setFilterValues] = useState({});
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [timeRange, setTimeRange] = useState({ start: "", end: "" });
  const [logsData, setLogsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visibleColumns, setVisibleColumns] = useState({});
  const [resetKey, setResetKey] = useState(0);
  const wsRef = React.useRef(null);

  // Pagination state for mobile cards
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Initialize search value from URL parameter
  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchValue(searchParam);
    }
  }, [searchParams]);

  const formatAction = (action, log = {}) => {
    if (!action) return "Unknown action";

    // Check if action is already a descriptive message (new format from backend)
    // These contain full sentences with employee names, IDs, etc.
    if (action.includes('Created employee') || 
        action.includes('Updated employee') ||
        action.includes('Created user account for') ||
        action.includes('Updated user account for') ||
        action.includes('Activated account for') ||
        action.includes('Deactivated account for') ||
        action.includes('User "') ||
        action.includes('Updated ')) {
      
      // Extract employee ID if present in format (XX-XXXX-XXXX)
      const empIDMatch = action.match(/\(([0-9]{2}-[0-9]{4}-[0-9]{4})\)/);
      const empID = empIDMatch ? empIDMatch[1] : null;
      
      if (empID && log.editedEmployeeName) {
        // Make the employee name clickable
        const parts = action.split(log.editedEmployeeName);
        if (parts.length === 2) {
          return (
            <span>
              {parts[0]}
              <Link
                to={`/employees?selected=${encodeURIComponent(empID)}`}
                className="text-red underline hover:text-redHover font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {log.editedEmployeeName}
              </Link>
              {parts[1]}
            </span>
          );
        }
      }
      
      // If no employee name to make clickable, just return the action as-is
      return action;
    }

    // Handle employee action types
    if (action === 'ADD_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      const employeeDeptID = log.employeeDepartmentID || '';
      const linkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Added Employee{' '}
          <Link
            to={linkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}under {log.employeeDepartmentName || 'Unknown Department'}
        </span>
      );
    }

    if (action === 'EDIT_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      const employeeDeptID = log.employeeDepartmentID || '';
      const linkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Edited{' '}
          <Link
            to={linkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          's information
        </span>
      );
    }

    if (action === 'ACTIVATE_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      const employeeDeptID = log.employeeDepartmentID || '';
      const linkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Activated{' '}
          <Link
            to={linkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          's Employee Status
        </span>
      );
    }

    if (action === 'DEACTIVATE_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      const employeeDeptID = log.employeeDepartmentID || '';
      const linkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Deactivated{' '}
          <Link
            to={linkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          's Employee Status
        </span>
      );
    }

    // Handle account action types
    if (action === 'ADD_USER' && log.affectedUsername && log.editedEmployeeName && log.editedEmployeeID) {
      const affectedUserDeptID = log.affectedUserDepartmentID || '';
      const employeeDeptID = log.employeeDepartmentID || affectedUserDeptID;
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.affectedUsername)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.affectedUsername)}`;
      const employeeLinkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Added account "
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.affectedUsername}
          </Link>
          " for{' '}
          <Link
            to={employeeLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}under {log.affectedUserDepartmentName || log.employeeDepartmentName || 'Unknown Department'}
        </span>
      );
    }

    if (action === 'EDIT_USER' && log.affectedUsername && log.editedEmployeeName) {
      const affectedUserDeptID = log.affectedUserDepartmentID || '';
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.affectedUsername)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.affectedUsername)}`;
      
      return (
        <span>
          Edited{' '}
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.affectedUsername}
          </Link>
          's user information ({log.editedEmployeeName}'s account)
        </span>
      );
    }

    if (action === 'RESET_PASSWORD' && log.affectedUsername && log.editedEmployeeName) {
      const affectedUserDeptID = log.affectedUserDepartmentID || '';
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.affectedUsername)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.affectedUsername)}`;
      
      return (
        <span>
          Resetted Password for{' '}
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.affectedUsername}
          </Link>
          {' '}({log.editedEmployeeName}'s account)
        </span>
      );
    }

    if (action === 'SET_PASSWORD' && log.username) {
      const affectedUserDeptID = log.affectedUserDepartmentID || log.departmentID || '';
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.username)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.username)}`;
      
      return (
        <span>
          User{' '}
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.username}
          </Link>
          {' '}set a password for their account
        </span>
      );
    }

    if (action === 'ACTIVATE_USER' && log.affectedUsername && log.editedEmployeeName && log.editedEmployeeID) {
      const affectedUserDeptID = log.affectedUserDepartmentID || '';
      const employeeDeptID = log.employeeDepartmentID || affectedUserDeptID;
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.affectedUsername)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.affectedUsername)}`;
      const employeeLinkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Activated{' '}
          <Link
            to={employeeLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          's account (
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.affectedUsername}
          </Link>
          )
        </span>
      );
    }

    if (action === 'DEACTIVATE_USER' && log.affectedUsername && log.editedEmployeeName && log.editedEmployeeID) {
      const affectedUserDeptID = log.affectedUserDepartmentID || '';
      const employeeDeptID = log.employeeDepartmentID || affectedUserDeptID;
      const accountsLinkUrl = affectedUserDeptID 
        ? `/accounts?selected=${encodeURIComponent(log.affectedUsername)}&department=${affectedUserDeptID}`
        : `/accounts?selected=${encodeURIComponent(log.affectedUsername)}`;
      const employeeLinkUrl = employeeDeptID 
        ? `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}&department=${employeeDeptID}`
        : `/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`;
      
      return (
        <span>
          Deactivated{' '}
          <Link
            to={employeeLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          's account (
          <Link
            to={accountsLinkUrl}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.affectedUsername}
          </Link>
          )
        </span>
      );
    }

    // Handle old action types (for backward compatibility with existing logs)
    // These are action codes like "CREATE_EMPLOYEE", "UPDATE_USER", etc.
    if (action === 'CREATE_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      return (
        <span>
          Created employee{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}({log.editedEmployeeID})
        </span>
      );
    }

    if (action === 'UPDATE_EMPLOYEE' && log.editedEmployeeName && log.editedEmployeeID) {
      return (
        <span>
          Updated employee{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}({log.editedEmployeeID})
        </span>
      );
    }

    if (action === 'CREATE_USER' && log.editedEmployeeName && log.editedEmployeeID) {
      return (
        <span>
          Created user account for{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}({log.editedEmployeeID})
        </span>
      );
    }

    if (action === 'UPDATE_USER' && log.editedEmployeeName && log.editedEmployeeID) {
      return (
        <span>
          Updated user account for{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}({log.editedEmployeeID})
        </span>
      );
    }

    if (action === 'TOGGLE_USER_STATUS' && log.editedEmployeeName && log.editedEmployeeID) {
      return (
        <span>
          Changed{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.editedEmployeeID)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.editedEmployeeName}
          </Link>
          {' '}({log.editedEmployeeID}) active status
        </span>
      );
    }

    // Document actions — rich sentence with clickable link
    const docActions = {
      CREATE_DOCUMENT: 'Added',
      UPDATE_DOCUMENT: 'Edited',
      ARCHIVE_DOCUMENT: 'Archived',
      DELETE_DOCUMENT: 'Deleted',
    };

    if (docActions[action] && (log.docCode || log.documentID)) {
      const verb = docActions[action];
      const docType = log.docType
        ? log.docType.charAt(0).toUpperCase() + log.docType.slice(1)
        : 'Document';
      const subject = log.docSubject || log.docCode || `#${log.documentID}`;
      const docCode = log.docCode;
      const label = docCode
        ? `${docType} - ${subject} (${docCode})`
        : `${docType} - ${subject}`;
      return docCode ? (
        <span>
          {verb} Document{' '}
          <Link
            to={`/documents?selected=${encodeURIComponent(docCode)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            "{label}"
          </Link>
        </span>
      ) : (
        <span>{verb} Document "{label}"</span>
      );
    }

    // Property actions — rich sentence with clickable link
    const propActions = {
      CREATE_PROPERTY: 'Added',
      UPDATE_PROPERTY: 'Updated',
      TRANSFER_PROPERTY: 'Transferred',
      CONDEMN_PROPERTY: 'Condemned',
      DELETE_PROPERTY: 'Deleted',
    };

    if (propActions[action] && (log.propCode || log.propertyID)) {
      const verb = propActions[action];
      const name = log.propertyName || log.propCode || `#${log.propertyID}`;
      const parNo = log.parNo || '';
      const propCode = log.propCode;
      const label = propCode
        ? `${name}${parNo ? ` - ${parNo}` : ''} (${propCode})`
        : `${name}${parNo ? ` - ${parNo}` : ''}`;
      const propLink = propCode ? (
        <Link
          to={`/properties?selected=${encodeURIComponent(propCode)}${action === 'CONDEMN_PROPERTY' ? '&status=Condemned' : ''}`}
          className="text-red underline hover:text-redHover font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          "{label}"
        </Link>
      ) : (
        <span>"{label}"</span>
      );
      const toEmployee = action === 'TRANSFER_PROPERTY' && log.transferredToName ? (
        <span> to{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.transferredToEmployeeID || log.transferredToName)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.transferredToName}
          </Link>
        </span>
      ) : null;
      return <span>{verb} PAR Property {propLink}{toEmployee}</span>;
    }

    const empID = log.employeeID ? ` (Employee #${log.employeeID})` : '';
    const supplyID = log.supplyID ? ` (Supply #${log.supplyID})` : '';

    // ICS actions — rich sentence with clickable link
    const icsActions = {
      CREATE_ICS: 'Added',
      UPDATE_ICS: 'Updated',
      TRANSFER_ICS: 'Transferred',
      CONDEMN_ICS: 'Condemned',
      DELETE_ICS: 'Deleted',
    };

    if (icsActions[action] && (log.icsCode || log.icsID)) {
      const verb = icsActions[action];
      const name = log.icsName || log.icsCode || `#${log.icsID}`;
      const desc = log.icsDescription || '';
      const icsCode = log.icsCode;
      const label = icsCode
        ? `${name}${desc ? ` - ${desc}` : ''} (${icsCode})`
        : `${name}${desc ? ` - ${desc}` : ''}`;
      const icsLink = icsCode ? (
        <Link
          to={`/properties?selected=${encodeURIComponent(icsCode)}${action === 'CONDEMN_ICS' ? '&status=Condemned' : ''}`}
          className="text-red underline hover:text-redHover font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          "{label}"
        </Link>
      ) : (
        <span>"{label}"</span>
      );
      const toEmployee = action === 'TRANSFER_ICS' && log.transferredToName ? (
        <span> to{' '}
          <Link
            to={`/employees?selected=${encodeURIComponent(log.transferredToEmployeeID || log.transferredToName)}`}
            className="text-red underline hover:text-redHover font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            {log.transferredToName}
          </Link>
        </span>
      ) : null;
      return <span>{verb} ICS Record {icsLink}{toEmployee}</span>;
    }

    // Supply actions — rich sentence with clickable link
    const supplyActions = {
      CREATE_SUPPLY: 'Added',
      UPDATE_SUPPLY: 'Edited',
      DELETE_SUPPLY: 'Deleted',
    };

    if (supplyActions[action] && (log.supplyDescription || log.supplyID)) {
      const verb = supplyActions[action];
      const name = log.supplyDescription || `Supply #${log.supplyID}`;
      const supplyLink = log.supplyID ? (
        <Link
          to={`/supplies?selected=${encodeURIComponent(log.supplyID)}`}
          className="text-red underline hover:text-redHover font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          {name}
        </Link>
      ) : <span>{name}</span>;
      return <span>{verb} Supply {supplyLink}</span>;
    }

    if (action === 'ISSUE_SUPPLY') {
      const supplyName = log.supplyDescription || null;
      const empName = log.transferredToName;
      const empID = log.transferredToEmployeeID;
      const supplyLink = supplyName && log.supplyID ? (
        <Link
          to={`/supplies?selected=${encodeURIComponent(log.supplyID)}`}
          className="text-red underline hover:text-redHover font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          {supplyName}
        </Link>
      ) : <span>{supplyName || 'supply'}</span>;
      const empLink = empName ? (
        <Link
          to={`/employees?selected=${encodeURIComponent(empID || empName)}`}
          className="text-red underline hover:text-redHover font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          {empName}
        </Link>
      ) : null;
      return <span>Issued {supplyLink}{empLink ? <> to {empLink}</> : ''}</span>;
    }

    const map = {
      LOGIN: "User logged into the system",
      LOGOUT: "User logged out of the system",
      CREATE_USER: "Created a new user account",
      UPDATE_USER: "Updated a user account",
      RESET_PASSWORD: "Reset a user's password",
      SET_PASSWORD: "Set a new password for an account",
      TOGGLE_USER_STATUS: "Changed an account's active status",
      CREATE_DOCUMENT: `Uploaded a new document`,
      UPDATE_DOCUMENT: `Updated a document`,
      DELETE_DOCUMENT: `Deleted a document`,
      ARCHIVE_DOCUMENT: `Archived a document`,
      CREATE_PROPERTY: `Added a new PAR property record`,
      UPDATE_PROPERTY: `Updated a PAR property record`,
      DELETE_PROPERTY: `Deleted a PAR property record`,
      TRANSFER_PROPERTY: `Transferred a PAR property to a new end user`,
      CONDEMN_PROPERTY: `Condemned a PAR property`,
      CREATE_ICS: "Added a new ICS record",
      UPDATE_ICS: "Updated an ICS record",
      DELETE_ICS: "Deleted an ICS record",
      TRANSFER_ICS: "Transferred an ICS record to a new end user",
      CONDEMN_ICS: "Condemned an ICS record",
      CREATE_SUPPLY: `Added a new supply item${supplyID}`,
      UPDATE_SUPPLY: `Updated a supply item${supplyID}`,
      DELETE_SUPPLY: `Deleted a supply item${supplyID}`,
      ISSUE_SUPPLY: `Issued a supply item${supplyID}`,
      CREATE_DEPARTMENT: "Created a new department",
      UPDATE_DEPARTMENT: "Updated a department",
      DELETE_DEPARTMENT: "Deleted a department",
      UPDATE_PROFILE_PHOTO: "Updated their profile photo",
    };
    if (map[action]) return map[action];
    return action
      .toLowerCase()
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  };

  const formatAMPM = (dateInput) => {
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '';
    let hours = d.getHours();
    const minutes = d.getMinutes();
    const seconds = d.getSeconds();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    const two = (n) => String(n).padStart(2, '0');
    return `${hours}:${two(minutes)}:${two(seconds)} ${ampm}`;
  };

  const formatAMPMFromParts = (dateStr, timeStr) => {
    if (!dateStr && !timeStr) return '';
    if (dateStr && timeStr) {
      // combine into ISO-ish string so Date parses it reliably
      const iso = `${dateStr}T${timeStr}`; // e.g. 2026-02-09T14:23:00
      return formatAMPM(iso);
    }
    return formatAMPM(dateStr || timeStr);
  };

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const logs = await apiClient.getLogs();
      const transformed = logs.map((log) => {
        const timestamp = new Date(log.timestamp);
        
        return {
          logID: log.logID,
          activityID: log.logID,
          date: timestamp.toISOString().split("T")[0],
          time: formatAMPM(timestamp),
          username: log.username || "Unknown",
          // store raw action + doc fields so the column renderer can build JSX
          actionKey: log.action,
          departmentName: log.departmentName ?? null,
          employeeDepartmentName: log.employeeDepartmentName ?? null,
          employeeDepartmentID: log.employeeDepartmentID ?? null,
          affectedUserID: log.affectedUserID ?? null,
          affectedUsername: log.affectedUsername ?? null,
          affectedUserDepartmentID: log.affectedUserDepartmentID ?? null,
          affectedUserDepartmentName: log.affectedUserDepartmentName ?? null,
          docCode: log.docCode ?? null,
          docType: log.docType ?? null,
          docSubject: log.docSubject ?? null,
          documentID: log.documentID ?? null,
          propCode: log.propCode ?? null,
          propertyName: log.propertyName ?? null,
          parNo: log.parNo ?? null,
          propertyID: log.propertyID ?? null,
          icsCode: log.icsCode ?? null,
          icsName: log.icsName ?? null,
          icsDescription: log.icsDescription ?? null,
          icsID: log.icsID ?? null,
          transferredToName: log.transferredToName ?? null,
          transferredToEmployeeID: log.transferredToEmployeeID ?? null,
          editedEmployeeName: log.editedEmployeeName ?? null,
          editedEmployeeID: log.editedEmployeeID ?? null,
          supplyID: log.supplyID ?? null,
          supplyDescription: log.supplyDescription ?? null,
          supplyCategory: log.supplyCategory ?? null,
          employeeID: log.employeeID ?? null,
          supplyID: log.supplyID ?? null,
          ipAddress: log.ipAddress || "",
        };
      });
      setLogsData(transformed);
      setError("");
    } catch (err) {
      console.error("Failed to fetch logs:", err);
      setError("Failed to load logs");
      setLogsData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch of logs
    fetchLogs();

    // Connect to WebSocket for real-time updates
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsURL = `${protocol}//${window.location.hostname}:5002`;
    
    wsRef.current = new WebSocket(wsURL);

    wsRef.current.onopen = () => {
      console.log('WebSocket connected');
    };

    wsRef.current.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'NEW_LOG') {
          const incoming = message.data || {};
          
          // Filter by department - all roles see only their own department's logs
          const userDepartmentID = localStorage.getItem('departmentID');
          
          if (userDepartmentID && incoming.departmentID) {
            if (String(incoming.departmentID) !== String(userDepartmentID)) {
              return; // Skip this log
            }
          }
          
          // Ensure incoming log time is formatted to AM/PM
          const formattedTime = formatAMPMFromParts(incoming.date, incoming.time);
          const incomingTransformed = {
            logID: incoming.id || incoming.logID,
            activityID: incoming.id || incoming.logID,
            date: incoming.date || (incoming.dateAndTime ? new Date(incoming.dateAndTime).toISOString().split('T')[0] : ''),
            time: formattedTime,
            username: incoming.username || 'Unknown',
            actionKey: incoming.action || null,
            departmentName: incoming.departmentName || null,
            employeeDepartmentName: incoming.employeeDepartmentName || null,
            employeeDepartmentID: incoming.employeeDepartmentID || null,
            affectedUserID: incoming.affectedUserID || null,
            affectedUsername: incoming.affectedUsername || null,
            affectedUserDepartmentID: incoming.affectedUserDepartmentID || null,
            affectedUserDepartmentName: incoming.affectedUserDepartmentName || null,
            docCode: incoming.docCode ?? null,
            docType: incoming.docType ?? null,
            docSubject: incoming.docSubject ?? null,
            documentID: incoming.documentID ?? null,
            propCode: incoming.propCode ?? null,
            propertyName: incoming.propertyName ?? null,
            parNo: incoming.parNo ?? null,
            propertyID: incoming.propertyID ?? null,
            icsCode: incoming.icsCode ?? null,
            icsName: incoming.icsName ?? null,
            icsDescription: incoming.icsDescription ?? null,
            icsID: incoming.icsID ?? null,
            transferredToName: incoming.transferredToName ?? null,
            transferredToEmployeeID: incoming.transferredToEmployeeID ?? null,
            editedEmployeeName: incoming.editedEmployeeName ?? null,
            editedEmployeeID: incoming.editedEmployeeID ?? null,
            supplyID: incoming.supplyID ?? null,
            supplyDescription: incoming.supplyDescription ?? null,
            supplyCategory: incoming.supplyCategory ?? null,
            employeeID: incoming.employeeID ?? null,
            supplyID: incoming.supplyID ?? null,
          };
          // Add new log to the beginning of the list
          setLogsData((prevLogs) => [incomingTransformed, ...prevLogs]);
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    wsRef.current.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    wsRef.current.onclose = () => {
      console.log('WebSocket disconnected');
    };

    // Cleanup on unmount
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const filters = [];

  // Table column definitions
  const columns = [
    { key: "date", label: "Date" },
    { key: "time", label: "Time" },
    { key: "username", label: "Username" },
    { 
      key: "actionKey", 
      label: "Action",
      render: (value, row) => formatAction(value, row),
    },
  ];

  const handleFilterChange = (key, value) => {
    setFilterValues((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Apply search, date, and time filtering client-side before passing data to Table
  const applyClientFilters = () => {
    let result = [...logsData];

    // Keyword search across specified fields
    if (searchValue && String(searchValue).trim() !== "") {
      const q = String(searchValue).toLowerCase();
      result = result.filter((r) => {
        return [r.activityID, r.username, r.actionKey, r.docCode, r.docSubject, r.propCode, r.propertyName, r.icsCode, r.icsName, r.supplyDescription].some((v) =>
          String(v || "").toLowerCase().includes(q)
        );
      });
    }

    // Date range
    if (dateRange.start) {
      result = result.filter((r) => {
        if (!r.date) return false;
        // Extract date portion accounting for timezone
        const d = new Date(r.date);
        const logDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return logDate >= dateRange.start;
      });
    }
    if (dateRange.end) {
      result = result.filter((r) => {
        if (!r.date) return false;
        const d = new Date(r.date);
        const logDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return logDate <= dateRange.end;
      });
    }

    // Time range
    if (timeRange.start) {
      result = result.filter((r) => r.time >= timeRange.start);
    }
    if (timeRange.end) {
      result = result.filter((r) => r.time <= timeRange.end);
    }

    return result;
  };

  // Pagination logic for mobile cards
  const filteredLogs = applyClientFilters();
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedLogs = filteredLogs.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchValue, dateRange, timeRange]);

  // Get department info from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';
  const userRole = localStorage.getItem('userRole');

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
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">LOGS</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">LOGS</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        <SearchSection
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Search ID, Username, Action"
          filters={filters}
          filterValues={filterValues}
          onFilterChange={handleFilterChange}
          showDateRange={true}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          showTimeRange={true}
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          onResetFilters={() => {
            setSearchValue("");
            setFilterValues({});
            setDateRange({ start: "", end: "" });
            setTimeRange({ start: "", end: "" });
            setResetKey((k) => k + 1);
          }}
        />

        {/* Logs Table - Desktop */}
        {loading && <PageLoader />}
        {error && <div className="p-4 text-center text-red-500">{error}</div>}
        {!loading && !error && (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table
                data={applyClientFilters()}
                columns={columns}
                rowKeyField="activityID"
                emptyMessage="No logs found"
                noCompress={true}
                statusOptions={[]}
                visibleColumns={visibleColumns}
                resetKey={resetKey}
              />
            </div>

            {/* Mobile Card View with Pagination */}
            <div className="md:hidden">
              {filteredLogs.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
                  No logs found
                </div>
              ) : (
                <>
                  {/* Cards */}
                  <div className="space-y-3">
                    {paginatedLogs.map((log) => (
                      <div
                        key={log.logID}
                        className="bg-white rounded-lg shadow-sm border border-gray-200"
                      >
                        <div className="p-4">
                          {/* Header Row */}
                          <div className="flex justify-between items-start mb-3 pb-3 border-b border-gray-100">
                            <div className="flex-1">
                              <div className="text-xs text-gray-500 mb-1">
                                {log.date} • {log.time}
                              </div>
                              <h3 className="font-semibold text-gray-900 text-sm">
                                {log.username}
                              </h3>
                            </div>
                          </div>

                          {/* Action */}
                          <div className="text-sm text-gray-700">
                            {formatAction(log.actionKey, log)}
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
                    Showing {startIndex + 1}-{Math.min(endIndex, filteredLogs.length)} of {filteredLogs.length} logs
                  </div>
                </>
              )}
            </div>
          </>
        )}
        
      </main>
    </div>
  );
}