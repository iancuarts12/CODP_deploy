import React from "react";
import { IoDownload, IoClose, IoDocumentText } from "react-icons/io5";

export default function PropertyReportDisplay({ report, onDownloadPDF, isGeneratingPDF, onClear, onDownloadCSV, isGeneratingCSV }) {
  const { metadata, summary, observations, parObservations, icsObservations, properties, icsItems } = report;

  // Determine which document types are included
  const documentTypes = metadata.documentTypes || ['PAR', 'ICS'];
  const showPAR = documentTypes.includes('PAR');
  const showICS = documentTypes.includes('ICS');
  const isBoth = showPAR && showICS;

  const formatRole = (role) => {
    if (!role) return '';
    const roleMap = { superadmin: 'Super Admin', admin: 'Admin', documentManager: 'Document Manager', documentViewer: 'Document Viewer', propertyCustodian: 'Property Custodian', propertyViewer: 'Property Viewer' };
    return roleMap[role] || role.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₱0.00';
    return `₱${parseFloat(amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="space-y-4 min-w-0 w-full">
      {/* Action Buttons at Top */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:gap-3 justify-end">
        <button
          onClick={onDownloadPDF}
          disabled={isGeneratingPDF}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-red text-white rounded-lg font-medium text-xs sm:text-sm shadow-md hover:shadow-lg hover:bg-redHover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all duration-200 overflow-hidden"
        >
          <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity duration-200"></div>
          <IoDownload className="text-base sm:text-lg relative z-10" />
          <span className="relative z-10">{isGeneratingPDF ? 'Generating PDF...' : 'Download PDF'}</span>
        </button>
        <button
          onClick={onDownloadCSV}
          disabled={isGeneratingCSV}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-red text-white rounded-lg font-medium text-xs sm:text-sm shadow-md hover:shadow-lg hover:bg-redHover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all duration-200 overflow-hidden"
        >
          <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity duration-200"></div>
          <IoDocumentText className="text-base sm:text-lg relative z-10" />
          <span className="relative z-10">{isGeneratingCSV ? 'Generating CSV...' : 'Download CSV'}</span>
        </button>
        <button
          onClick={onClear}
          className="group relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-white border-2 border-gray-300 text-gray-700 rounded-lg font-medium text-xs sm:text-sm shadow-sm hover:shadow-md hover:border-red-500 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-all duration-200"
        >
          <IoClose className="text-base sm:text-lg group-hover:rotate-90 transition-transform duration-200" />
          <span>Clear Report</span>
        </button>
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 min-w-0 overflow-hidden">
        {/* Header */}
        <div className="text-center border-b pb-4 sm:pb-6">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-main uppercase tracking-wide mb-2">
            Properties Report
          </h1>
          <p className="text-xs sm:text-sm text-secondary max-w-3xl mx-auto px-2">
            This Property Report presents a comprehensive analysis of properties managed by the {metadata.departmentName || 'EDPS Office'} during the selected period.
          </p>
        </div>

        {/* Metadata */}
        <div className="bg-gray-50 rounded-lg p-3 sm:p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Report Type</p>
              <p className="text-sm font-medium text-main">
                {metadata.reportType === 'customRange' ? 'Custom Range' : `Annual Report (${metadata.year})`}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Date Covered</p>
              <p className="text-sm font-medium text-main">
                {formatDate(metadata.startDate)} - {formatDate(metadata.endDate)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Date Generated</p>
              <p className="text-sm font-medium text-main">{formatDateTime(metadata.generatedDate)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Generated By</p>
              <p className="text-sm font-medium text-main">
                {metadata.generatedBy} - {formatRole(metadata.userRole)}
              </p>
            </div>
            {metadata.reportType === 'customRange' && metadata.employeeFilter && metadata.employeeFilter !== 'All Employees' && (
              <div>
                <p className="text-xs font-semibold text-secondary uppercase tracking-wide">Employee Filter</p>
                <p className="text-sm font-medium text-main">{metadata.employeeNames || metadata.employeeFilter}</p>
              </div>
            )}
          </div>
        </div>

        {/* Report Summary */}
        {metadata.reportType !== 'annualReport' && (
        <div className="space-y-3 sm:space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
            Report Summary
          </h2>
          <div className="bg-mainTertiary/10 rounded-lg p-3 sm:p-4">
            <p className="text-sm sm:text-base text-main mb-3">
              During the selected reporting period, a total of <span className="font-bold text-red">{summary.total}</span> {showPAR && showICS ? 'properties' : showPAR ? 'PAR properties' : 'ICS properties'} were recorded in the {metadata.departmentName || 'EDPS Office'} system.
            </p>
            
            {/* ICS vs PAR Distribution - Only show if both types are included */}
            {showPAR && showICS && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-4">
                <div className="bg-blue-100 rounded-lg p-3 text-center border-2 border-blue-300">
                  <p className="text-xl sm:text-2xl font-bold text-blue-700">{summary.icsCount || 0}</p>
                  <p className="text-xs font-semibold text-blue-700 uppercase">ICS Properties</p>
                </div>
                <div className="bg-purple-100 rounded-lg p-3 text-center border-2 border-purple-300">
                  <p className="text-xl sm:text-2xl font-bold text-purple-700">{summary.parCount || 0}</p>
                  <p className="text-xs font-semibold text-purple-700 uppercase">PAR Properties</p>
                </div>
              </div>
            )}

            {/* Status Distribution */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
              <div className="bg-green rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-greenDark">{summary.byStatus['Serviceable'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-greenDark uppercase">Serviceable</p>
              </div>
              <div className="bg-orange rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-orangeDark">{summary.byStatus['Unserviceable'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-orangeDark uppercase">Unserviceable</p>
              </div>
              <div className="bg-yellow rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-yellowDark">{summary.byStatus['For Repair'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-yellowDark uppercase">For Repair</p>
              </div>
              <div className="bg-red rounded-lg p-2 sm:p-3 text-center">
                <p className="text-lg sm:text-2xl font-bold text-white">{summary.byStatus['Condemned'] || 0}</p>
                <p className="text-[10px] sm:text-xs font-semibold text-white uppercase">Condemned</p>
              </div>
            </div>
          </div>
        </div>
        )} {/* end annualReport check for summary */}

        {/* Observations */}
        {metadata.reportType !== 'annualReport' && (isBoth ? (
          // Show separate observations for PAR and ICS when both are selected
          <>
            {/* PAR Observations */}
            {parObservations && parObservations.length > 0 && (
              <div className="space-y-3 sm:space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
                  PAR Property Observations
                </h2>
                <div className="bg-blue-50 rounded-lg p-3 sm:p-4 border-l-4 border-blue-500">
                  <ul className="space-y-2">
                    {parObservations.map((observation, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-blue-600 font-bold mr-2 flex-shrink-0">•</span>
                        <span className="text-xs sm:text-sm text-main">{observation}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* ICS Observations */}
            {icsObservations && icsObservations.length > 0 && (
              <div className="space-y-3 sm:space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
                  ICS Property Observations
                </h2>
                <div className="bg-purple-50 rounded-lg p-3 sm:p-4 border-l-4 border-purple-500">
                  <ul className="space-y-2">
                    {icsObservations.map((observation, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-purple-600 font-bold mr-2 flex-shrink-0">•</span>
                        <span className="text-xs sm:text-sm text-main">{observation}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </>
        ) : (
          // Show single observations section for PAR-only or ICS-only
          <div className="space-y-3 sm:space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
              Observations
            </h2>
            <div className="bg-gray-50 rounded-lg p-3 sm:p-4">
              <ul className="space-y-2">
                {observations && observations.length > 0 ? (
                  observations.map((observation, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-red font-bold mr-2 flex-shrink-0">•</span>
                      <span className="text-xs sm:text-sm text-main">{observation}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-xs sm:text-sm text-gray-500 italic">No observations available for this report.</li>
                )}
              </ul>
            </div>
          </div>
        ))}
        {/* end annualReport check for observations */}

        {/* Property Details Table - Only show if PAR is selected */}
        {showPAR && (
          <div className="space-y-3 sm:space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
              PAR Property Details
            </h2>
            {properties && properties.length > 0 ? (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <div className="inline-block min-w-full align-middle">
                  <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-main">
                        <tr>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Property ID
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            PAR No
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Property Name
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Description
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Serial No
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Qty
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Unit
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Unit Cost
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Supplier
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            PO No
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Invoice No
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Est. Life
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Date Acquired
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Status
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            End User
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {properties.map((prop, index) => (
                          <tr key={prop.propertyID} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs font-medium text-main">
                              {prop.propertyID}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.parNo || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {prop.propertyName || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {prop.description || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.serialNo || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.quantity || '1'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.unit || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {formatCurrency(prop.unitCost)}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {prop.supplier || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.poNo || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.invoiceNo || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.estUsageLife ? `${prop.estUsageLife} yrs` : '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {prop.dateAcquired ? formatDate(prop.dateAcquired) : '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap">
                              <span className={`px-2 sm:px-3 py-1 rounded-full text-[9px] sm:text-xs font-semibold uppercase ${
                                prop.status === 'Serviceable' ? 'bg-green text-greenDark' :
                                prop.status === 'Unserviceable' ? 'bg-orange text-orangeDark' :
                                prop.status === 'For Repair' ? 'bg-yellow text-yellowDark' :
                                prop.status === 'Condemned' ? 'bg-red text-redDark' :
                                'bg-gray-200 text-gray-800'
                              }`}>
                                {prop.status || '—'}
                              </span>
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {prop.endUserName || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">No PAR properties found for this period.</p>
            )}
          </div>
        )}

        {/* ICS Items Table - Only show if ICS is selected */}
        {showICS && (
          <div className="space-y-3 sm:space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-main uppercase tracking-wide border-b pb-2">
              ICS Property Details
            </h2>
            {icsItems && icsItems.length > 0 ? (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <div className="inline-block min-w-full align-middle">
                  <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-mainTertiary">
                        <tr>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Inventory #
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Property Name
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Description
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Qty
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Unit
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Unit Cost
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Total Cost
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Status
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            End User
                          </th>
                          <th className="px-2 sm:px-3 py-2 sm:py-3 text-left text-[10px] sm:text-xs font-semibold text-white uppercase tracking-wider whitespace-nowrap">
                            Date Created
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {icsItems.map((item, index) => (
                          <tr key={item.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs font-medium text-main">
                              {item.inventoryItemNumber || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {item.propertyName || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {item.descriptions || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {item.quantity || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {item.unit || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {formatCurrency(item.unitCost)}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {formatCurrency(item.totalCost)}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap">
                              <span className={`px-2 sm:px-3 py-1 rounded-full text-[9px] sm:text-xs font-semibold uppercase ${
                                item.status === 'Serviceable' ? 'bg-green text-greenDark' :
                                item.status === 'Unserviceable' ? 'bg-orange text-orangeDark' :
                                item.status === 'For Repair' ? 'bg-yellow text-yellowDark' :
                                item.status === 'Condemned' ? 'bg-red text-redDark' :
                                'bg-gray-200 text-gray-800'
                              }`}>
                                {item.status || '—'}
                              </span>
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 text-[10px] sm:text-xs text-mainSecondary max-w-xs truncate">
                              {item.endUserName || '—'}
                            </td>
                            <td className="px-2 sm:px-3 py-2 sm:py-3 whitespace-nowrap text-[10px] sm:text-xs text-mainSecondary">
                              {item.createdAt ? formatDate(item.createdAt) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">No ICS items found for this period.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
