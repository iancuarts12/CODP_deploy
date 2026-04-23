import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { HiMenu } from 'react-icons/hi';
import SideNav from '../../components/SideNav';
import Profile from '../../components/Profile';
import DateTimeDisplay from '../../components/DateTimeDisplay';
import DocumentStatusChart from '../../components/DocumentStatusChart';
import DocumentTypeChart from '../../components/DocumentTypeChart';
import Toast from '../../components/Toast';
import PageLoader from '../../components/PageLoader';
import { API_BASE } from '../../api/apiClient';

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

function Dashboard() {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [properties, setProperties] = useState([]);
  const [icsProperties, setIcsProperties] = useState([]);
  const [supplies, setSupplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
  });

  // Fetch documents, properties, and supplies
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        const headers = {
          'x-user-role': localStorage.getItem('userRole') || '',
          'x-department-id': localStorage.getItem('departmentID') || '',
        };
        
        const [docsRes, propsRes, suppliesRes, icsRes] = await Promise.all([
          fetch(`${API_BASE}/documents`, { headers }),
          fetch(`${API_BASE}/properties`, { headers }),
          fetch(`${API_BASE}/supplies`, { headers }),
          fetch(`${API_BASE}/ics`, { headers }),
        ]);

        if (!docsRes.ok || !propsRes.ok || !suppliesRes.ok || !icsRes.ok) {
          throw new Error('Failed to fetch data');
        }

        const docsData = await docsRes.json();
        const propsData = await propsRes.json();
        const suppliesData = await suppliesRes.json();
        const icsData = await icsRes.json();

        setDocuments(docsData || []);
        setProperties(propsData || []);
        setSupplies(suppliesData || []);
        setIcsProperties(icsData || []);
        setError(null);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Get latest 5 documents (excluding archived) - MEMOIZED
  const latestDocuments = useMemo(() => {
    return documents
      .filter(doc => doc.docStatus !== 'Archived')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);
  }, [documents]);

  // Get documents for archival (excluding archived) - MEMOIZED
  const forArchivalDocuments = useMemo(() => {
    return documents
      .filter(doc => doc.docStatus === 'For Archival')
      .sort((a, b) => new Date(b.dateReceived || b.createdAt) - new Date(a.dateReceived || a.createdAt));
  }, [documents]);

  // Calculate document status counts - MEMOIZED
  const statusCounts = useMemo(() => ({
    Completed: documents.filter(d => d.docStatus === 'Completed').length,
    Ongoing: documents.filter(d => d.docStatus === 'Ongoing').length,
    'For Archival': documents.filter(d => d.docStatus === 'For Archival').length,
    Archived: documents.filter(d => d.docStatus === 'Archived').length,
  }), [documents]);

  // Combine PAR properties and ICS properties - MEMOIZED
  const allProperties = useMemo(() => {
    return [
      ...properties,
      ...icsProperties.map(i => ({ ...i, propertyID: i.icsID, _isICS: true })),
    ];
  }, [properties, icsProperties]);

  // Calculate property status counts - MEMOIZED
  const propertyStatusCounts = useMemo(() => ({
    Serviceable: allProperties.filter(p => p.status === 'Serviceable').length,
    'For Repair': allProperties.filter(p => p.status === 'For Repair').length,
    Unserviceable: allProperties.filter(p => p.status === 'Unserviceable').length,
    Condemned: allProperties.filter(p => p.status === 'Condemned').length,
  }), [allProperties]);

  // Filter properties for display (exclude condemned) - MEMOIZED
  const displayProperties = useMemo(() => {
    return allProperties.filter(p => p.status !== 'Condemned');
  }, [allProperties]);

  // Get properties for repair - MEMOIZED
  const forRepairProperties = useMemo(() => {
    return displayProperties.filter(p => p.status === 'For Repair').slice(0, 3);
  }, [displayProperties]);

  // Get unserviceable properties - MEMOIZED
  const unserviceableProperties = useMemo(() => {
    return displayProperties.filter(p => p.status === 'Unserviceable').slice(0, 3);
  }, [displayProperties]);

  // Get low stock supplies (quantity < 5) - MEMOIZED
  const lowStockSupplies = useMemo(() => {
    return supplies
      .filter(s => s.quantity < 5)
      .sort((a, b) => a.quantity - b.quantity);
  }, [supplies]);

  const handleArchiveDocument = async (docID) => {
    try {
      const headers = {
        'Content-Type': 'application/json',
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      };
      
      const response = await fetch(`${API_BASE}/documents/${docID}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ docStatus: 'Archived' }),
      });

      if (!response.ok) throw new Error('Failed to archive document');

      // Refresh documents
      const docsRes = await fetch(`${API_BASE}/documents`, { headers });
      const docsData = await docsRes.json();
      setDocuments(docsData || []);

      setToast({
        isVisible: true,
        message: 'Document archived successfully',
      });
    } catch (err) {
      console.error('Error archiving document:', err);
      setToast({
        isVisible: true,
        message: 'Failed to archive document',
      });
    }
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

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
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">{departmentName} ({departmentCode})</p>
            )}
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">DASHBOARD</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">DASHBOARD</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        {loading ? (
          <PageLoader />
        ) : error ? (
          <div className="flex justify-center items-center h-96">
            <p className="text-red-500">Error: {error}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* LEFT COLUMN - DOCUMENTS */}
            <div className="space-y-4 sm:space-y-6">
              {/* DOCUMENTS HEADER */}
              <h2 className="text-xs sm:text-sm font-semibold text-main uppercase tracking-widest">Documents</h2>

              {/* OVERVIEW SECTION */}
              <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                <h3 className="text-xs font-semibold text-main uppercase tracking-widest mb-3 sm:mb-4">Overview</h3>
                
                {/* Charts Container - with horizontal scroll on mobile */}
                <div className="overflow-x-auto -mx-3 sm:mx-0">
                  <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-center justify-center min-w-[500px] sm:min-w-0 px-3 sm:px-0">
                    {/* Status Chart Container */}
                    <div className="flex-1 flex flex-col items-center gap-2 sm:gap-3 w-full">
                      <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32">
                        <DocumentStatusChart data={statusCounts} />
                      </div>
                      {/* Status Legend - 2x2 Grid */}
                      <div className="grid grid-cols-2 gap-x-2 sm:gap-x-3 gap-y-1.5 sm:gap-y-2">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-2 h-2 rounded-full bg-green"></div>
                          <span className="text-xs text-gray-700 font-medium">Completed</span>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-2 h-2 rounded-full bg-yellow"></div>
                          <span className="text-xs text-gray-700 font-medium">Ongoing</span>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-2 h-2 rounded-full bg-orange"></div>
                          <span className="text-xs text-gray-700 font-medium">For Archival</span>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-2 h-2 rounded-full bg-red"></div>
                          <span className="text-xs text-gray-700 font-medium">Archived</span>
                        </div>
                      </div>
                    </div>

                    {/* Type Chart Container */}
                    <div className="flex-1 h-32 sm:h-36 md:h-40 w-full">
                      <DocumentTypeChart documents={documents} />
                    </div>
                  </div>
                </div>
              </div>

              {/* LATEST DOCUMENTS SECTION */}
              <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-xs font-semibold text-main uppercase tracking-widest">Latest Documents</h3>
                  <a href="/documents" className="text-xs font-semibold text-red uppercase tracking-widest hover:text-redHover">View All</a>
                </div>
                
                <div className="overflow-x-auto -mx-3 sm:mx-0">
                  <table className="w-full text-xs sm:text-sm min-w-[500px] sm:min-w-0">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Document ID</th>
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Type</th>
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Date</th>
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestDocuments.length > 0 ? (
                        latestDocuments.map((doc) => (
                          <tr 
                            key={doc.docID} 
                            className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition"
                            onClick={() => navigate(`/documents?selected=${doc.docID}`)}
                          >
                            <td className="py-2 px-2 text-gray-700 truncate cursor-pointer hover:text-red transition">{doc.docID}</td>
                            <td className="py-2 px-2 text-gray-600 truncate cursor-pointer hover:text-red transition">{doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : 'N/A'}</td>
                            <td className="py-2 px-2 text-gray-600 cursor-pointer hover:text-red transition">
                              {doc.dateReceived ? new Date(doc.dateReceived).toLocaleDateString() : 'N/A'}
                            </td>
                            <td className="py-2 px-2">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${getStatusColor(doc.docStatus)}`}>
                                {doc.docStatus}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" className="py-2 text-center text-gray-500">
                            No documents found
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* FOR ARCHIVAL SECTION */}
              <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-xs font-semibold text-main uppercase tracking-widest">For Archival</h3>
                  <button
                    onClick={() => navigate('/documents?status=For%20Archival')}
                    className="text-xs font-semibold text-red uppercase tracking-widest hover:text-redHover transition"
                  >
                  View All
                  </button>
                </div>
                
                <div className="overflow-x-auto -mx-3 sm:mx-0">
                  <table className="w-full text-xs sm:text-sm min-w-[500px] sm:min-w-0">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Document ID</th>
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Type</th>
                        <th className="text-left py-2 px-2 font-semibold text-gray-600">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forArchivalDocuments.length > 0 ? (
                        forArchivalDocuments.slice(0, 5).map((doc) => (
                          <tr 
                            key={doc.docID} 
                            className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition"
                            onClick={() => navigate(`/documents?status=For%20Archival&selected=${doc.docID}`)}
                          >
                            <td className="py-2 px-2 text-gray-700 truncate cursor-pointer hover:text-red transition">
                              {doc.docID}
                            </td>
                            <td className="py-2 px-2 text-gray-600 truncate cursor-pointer hover:text-red transition">{doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : 'N/A'}</td>
                            <td className="py-2 px-2 text-gray-600 cursor-pointer hover:text-red transition">
                              {doc.dateReceived ? new Date(doc.dateReceived).toLocaleDateString() : 'N/A'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="3" className="py-2 text-center text-gray-500">
                            No documents for archival
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {forArchivalDocuments.length > 5 && (
                  <p className="text-xs text-gray-400 mt-2 text-center">
                    And {forArchivalDocuments.length - 5} more
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN - PROPERTIES AND SUPPLIES */}
            <div className="space-y-4 sm:space-y-6">
              {/* PROPERTIES HEADER */}
              <h2 className="text-xs sm:text-sm font-semibold text-main uppercase tracking-widest">Properties</h2>

              {/* STATUS BAR CHART */}
              <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                <h3 className="text-xs font-semibold text-main uppercase tracking-widest mb-2 sm:mb-3">Status</h3>
                
                {/* Status Bar */}
                <div className="flex h-3 sm:h-4 rounded-lg overflow-hidden mb-2 shadow-sm">
                  {propertyStatusCounts.Serviceable > 0 && <div className="bg-green" style={{ flex: propertyStatusCounts.Serviceable }}></div>}
                  {propertyStatusCounts['For Repair'] > 0 && <div className="bg-yellow" style={{ flex: propertyStatusCounts['For Repair'] }}></div>}
                  {propertyStatusCounts.Unserviceable > 0 && <div className="bg-orange" style={{ flex: propertyStatusCounts.Unserviceable }}></div>}
                  {propertyStatusCounts.Condemned > 0 && <div className="bg-red" style={{ flex: propertyStatusCounts.Condemned }}></div>}
                </div>

                {/* Status Legend */}
                <div className="flex gap-2 sm:gap-3 text-xs flex-wrap">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-green"></div>
                    <span className="text-gray-600">Serviceable ({propertyStatusCounts.Serviceable})</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-yellow"></div>
                    <span className="text-gray-600">For Repair ({propertyStatusCounts['For Repair']})</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-orange"></div>
                    <span className="text-gray-600">Unserviceable ({propertyStatusCounts.Unserviceable})</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-red"></div>
                    <span className="text-gray-600">Condemned ({propertyStatusCounts.Condemned})</span>
                  </div>
                </div>
              </div>

              {/* FOR REPAIR AND UNSERVICEABLE SECTIONS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/* FOR REPAIR */}
                <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                  <div className="flex justify-between items-center mb-2 sm:mb-3">
                    <h3 className="text-xs font-semibold text-main uppercase tracking-widest">For Repair</h3>
                    <a href="/properties?status=For%20Repair" className="text-xs font-semibold text-red uppercase tracking-widest hover:text-redHover">View All</a>
                  </div>
                  
                  {displayProperties.filter(p => p.status === 'For Repair').length > 0 ? (
                    <>
                      <div className="overflow-x-auto -mx-3 sm:mx-0">
                        <table className="w-full text-xs sm:text-sm min-w-[250px] sm:min-w-0">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="text-left py-2 px-1 font-semibold text-gray-600">Property ID</th>
                              <th className="text-left py-2 px-1 font-semibold text-gray-600">Property Name</th>
                            </tr>
                          </thead>
                          <tbody>
                            {forRepairProperties.map((prop) => (
                              <tr key={prop.propertyID} className="border-b border-gray-100 hover:bg-gray-50">
                                <td 
                                  className="py-2 px-1 text-gray-700 truncate cursor-pointer hover:text-red transition"
                                  onClick={() => navigate(`/properties?selected=${prop.propertyID}`)}
                                >
                                  {prop.propertyID}
                                </td>
                                <td 
                                  className="py-2 px-1 text-gray-600 truncate cursor-pointer hover:text-red transition"
                                  onClick={() => navigate(`/properties?selected=${prop.propertyID}`)}
                                >
                                  {prop.propertyName}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {displayProperties.filter(p => p.status === 'For Repair').length > 3 && (
                        <p className="text-xs text-gray-400 mt-2 text-center">
                          And {displayProperties.filter(p => p.status === 'For Repair').length - 3} more
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 py-4">No properties for repair</p>
                  )}
                </div>

                {/* UNSERVICEABLE */}
                <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                  <div className="flex justify-between items-center mb-2 sm:mb-3">
                    <h3 className="text-xs font-semibold text-main uppercase tracking-widest">Unserviceable</h3>
                    <a href="/properties?status=Unserviceable" className="text-xs font-semibold text-red uppercase tracking-widest hover:text-redHover">View All</a>
                  </div>
                  
                  {displayProperties.filter(p => p.status === 'Unserviceable').length > 0 ? (
                    <>
                      <div className="overflow-x-auto -mx-3 sm:mx-0">
                        <table className="w-full text-xs sm:text-sm min-w-[250px] sm:min-w-0">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="text-left py-2 px-1 font-semibold text-gray-600">Property ID</th>
                              <th className="text-left py-2 px-1 font-semibold text-gray-600">Property Name</th>
                            </tr>
                          </thead>
                          <tbody>
                            {unserviceableProperties.map((prop) => (
                              <tr key={prop.propertyID} className="border-b border-gray-100 hover:bg-gray-50">
                                <td 
                                  className="py-2 px-1 text-gray-700 truncate cursor-pointer hover:text-red transition"
                                  onClick={() => navigate(`/properties?selected=${prop.propertyID}`)}
                                >
                                  {prop.propertyID}
                                </td>
                                <td 
                                  className="py-2 px-1 text-gray-600 truncate cursor-pointer hover:text-red transition"
                                  onClick={() => navigate(`/properties?selected=${prop.propertyID}`)}
                                >
                                  {prop.propertyName}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {displayProperties.filter(p => p.status === 'Unserviceable').length > 3 && (
                        <p className="text-xs text-gray-400 mt-2 text-center">
                          And {displayProperties.filter(p => p.status === 'Unserviceable').length - 3} more
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-gray-500 py-4">No unserviceable properties</p>
                  )}
                </div>
              </div>

              {/* SUPPLIES HEADER */}
              <h2 className="text-xs sm:text-sm font-semibold text-main uppercase tracking-widest">Supplies</h2>

              {/* LOW STOCK SUPPLIES SECTION */}
              <div className="bg-white rounded-lg shadow-md p-3 sm:p-4">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-xs font-semibold text-main uppercase tracking-widest">Low Stock Supplies</h3>
                  <button
                    onClick={() => navigate('/supplies')}
                    className="text-xs cursor-pointer font-semibold text-red uppercase tracking-widest hover:text-redHover transition"
                  >
                    View All
                  </button>
                </div>
                
                {supplies.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4">No supplies found</p>
                ) : lowStockSupplies.length > 0 ? (
                  <>
                  <div className="overflow-x-auto -mx-3 sm:mx-0">
                    <table className="w-full text-xs sm:text-sm min-w-[500px] sm:min-w-0">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-2 px-2 font-semibold text-gray-600">Category</th>
                          <th className="text-left py-2 px-2 font-semibold text-gray-600">Supply Description</th>
                          <th className="text-left py-2 px-2 font-semibold text-gray-600">Quantity</th>
                          <th className="text-left py-2 px-2 font-semibold text-gray-600">Unit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lowStockSupplies.slice(0, 5).map((supply) => (
                          <tr key={supply.supplyID} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-2 px-2 text-gray-700">{supply.category || 'N/A'}</td>
                            <td className="py-2 px-2 text-gray-600 truncate">{supply.supplyDescription || 'N/A'}</td>
                            <td className="py-2 px-2">
                              <span className={`font-semibold ${supply.quantity === 0 ? 'text-red' : 'text-orange'}`}>
                                {supply.quantity}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-gray-600">{supply.unit || 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {lowStockSupplies.length > 5 && (
                    <p className="text-xs text-gray-400 mt-2 text-center">
                      And {lowStockSupplies.length - 5} more
                    </p>
                  )}
                </>
                ) : (
                  <p className="text-sm text-gray-500 py-4">All supplies are well stocked</p>
                )}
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

export default Dashboard;
