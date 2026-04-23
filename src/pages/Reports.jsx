import React, { useState, useEffect } from "react";
import SideNav from "../components/SideNav";
import DateTimeDisplay from "../components/DateTimeDisplay";
import Profile from "../components/Profile";
import GenerateDocumentReportModal from "../components/GenerateDocumentReportModal";
import GeneratePropertyReportModal from "../components/GeneratePropertyReportModal";

import GenerateSuppliesReportModal from "../components/GenerateSuppliesReportModal";
import DocumentReportDisplay from "../components/DocumentReportDisplay";
import PropertyReportDisplay from "../components/PropertyReportDisplay";
import SuppliesReportDisplay from "../components/SuppliesReportDisplay";
import { HiMenu } from "react-icons/hi";
import { apiClient } from "../api/apiClient";
import GenerateDocumentReport from "../assets/images/GenerateDocumentReport.svg";
import GeneratePropertyReport from "../assets/images/GeneratePropertyReport.svg";

import GenerateSuppliesReport from "../assets/images/GenerateSuppliesReport.svg";

export default function Reports() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDocumentReportModalOpen, setIsDocumentReportModalOpen] = useState(false);
  const [isPropertyReportModalOpen, setIsPropertyReportModalOpen] = useState(false);

  const [isSuppliesReportModalOpen, setIsSuppliesReportModalOpen] = useState(false);
  
  // Report generation states
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [generatedReport, setGeneratedReport] = useState(null);
  const [reportType, setReportType] = useState(null); // 'document' or 'property'
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingCSV, setIsGeneratingCSV] = useState(false);
  const [error, setError] = useState(null);

  const userRole = localStorage.getItem("userRole");
  const userID = localStorage.getItem("userID");

  // Load report from sessionStorage on mount (clears on browser close)
  useEffect(() => {
    const savedReport = sessionStorage.getItem("generatedReport");
    const savedReportType = sessionStorage.getItem("reportType");
    if (savedReport && savedReportType) {
      try {
        setGeneratedReport(JSON.parse(savedReport));
        setReportType(savedReportType);
      } catch (err) {
        console.error("Error loading saved report:", err);
        sessionStorage.removeItem("generatedReport");
        sessionStorage.removeItem("reportType");
      }
    }
  }, []);

  // Save report to sessionStorage whenever it changes
  useEffect(() => {
    if (generatedReport && reportType) {
      sessionStorage.setItem("generatedReport", JSON.stringify(generatedReport));
      sessionStorage.setItem("reportType", reportType);
    }
  }, [generatedReport, reportType]);

  const handleClearReport = () => {
    setGeneratedReport(null);
    setReportType(null);
    sessionStorage.removeItem("generatedReport");
    sessionStorage.removeItem("reportType");
    setError(null);
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  const handleGenerateDocumentReport = async (reportData) => {
    setIsGeneratingReport(true);
    setError(null);
    setGeneratedReport(null);
    setReportType(null);

    try {
      const response = await apiClient.generateDocumentReport({
        ...reportData,
        userID: parseInt(userID)
      });

      if (response.success) {
        setGeneratedReport(response.report);
        setReportType('document');
        setIsDocumentReportModalOpen(false);
      } else {
        setError(response.error || 'Failed to generate report');
      }
    } catch (err) {
      console.error('Error generating report:', err);
      setError('Failed to generate report. Please try again.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadPDF = () => {
    if (!generatedReport || !reportType) return;

    if (reportType === 'document') {
      handleDownloadDocumentPDF();
    } else if (reportType === 'property') {
      handleDownloadPropertyPDF();
    } else if (reportType === 'supplies') {
      handleDownloadSuppliesPDF();
    }
  };

  const formatRole = (role) => {
    if (!role) return '';
    const roleMap = {
      superadmin: 'Super Admin',
      admin: 'Admin',
      documentManager: 'Document Manager',
      documentViewer: 'Document Viewer',
      propertyCustodian: 'Property Custodian',
      propertyViewer: 'Property Viewer',
    };
    return roleMap[role] || role.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
  };

  const handleDownloadDocumentPDF = () => {
    setIsGeneratingPDF(true);

    // Use setTimeout to allow UI to update before heavy PDF generation
    setTimeout(() => {
      try {
        // Import jsPDF and autoTable
        const { jsPDF } = window.jspdf;
        // Use portrait orientation
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'legal' });
        
        const { metadata, summary, observations, documents } = generatedReport;

        // Helper function to format dates
        const formatDate = (dateString) => {
          if (!dateString) return '—';
          return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
        };

        const formatDateTime = (dateString) => {
          if (!dateString) return '—';
          return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        };

        let yPosition = 20;

        // Title
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text('DOCUMENTS REPORT', doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += 10;

        // Description
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        const description = `This Document Report presents a summary of documents processed by the ${localStorage.getItem('departmentName') || 'EDPS Office'} during the selected period.`;
        const splitDescription = doc.splitTextToSize(description, 171);
        doc.text(splitDescription, doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += splitDescription.length * 4 + 5;

        // Metadata
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`Date Covered: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${formatDate(metadata.startDate)} - ${formatDate(metadata.endDate)}`, 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Date Generated: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(formatDateTime(metadata.generatedDate), 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Generated By: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${metadata.generatedBy} - ${formatRole(metadata.userRole)}`, 55, yPosition);
        yPosition += 10;

        // Report Summary
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('REPORT SUMMARY', 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`During the selected reporting period, a total of ${summary.total} documents were recorded in the ${localStorage.getItem('departmentName') || 'EDPS Office'} system.`, 20, yPosition, { maxWidth: 171 });
        yPosition += 10;

        doc.text(`• ${summary.byStatus['Ongoing'] || 0} documents are currently Ongoing`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['Completed'] || 0} documents are Completed`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['For Archival'] || 0} documents are marked For Archival`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['Archived'] || 0} documents have been fully Archived`, 25, yPosition);
        yPosition += 10;

        // Observations
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('OBSERVATIONS', 20, yPosition);
        yPosition += 8;

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        observations.forEach((observation) => {
          const splitObs = doc.splitTextToSize(`• ${observation}`, 171);
          
          // Check if we need a new page
          if (yPosition + (splitObs.length * 5) > doc.internal.pageSize.getHeight() - 20) {
            doc.addPage();
            yPosition = 20;
          }
          
          doc.text(splitObs, 25, yPosition);
          yPosition += splitObs.length * 5 + 2;
        });

        yPosition += 5;

        // Document Details Table
        if (yPosition > doc.internal.pageSize.getHeight() - 40) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('DOCUMENT DETAILS', 20, yPosition);
        yPosition += 5;

        // Prepare table data
        const tableData = documents.map(doc => [
          doc.docID,
          doc.referenCode || '—',
          doc.subjects || '—',
          doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : '—',
          doc.nameSender || '—',
          doc.receivedBy || '—',
          doc.docDescription || '—',
          doc.docStatus || '—',
          doc.datePassed ? formatDate(doc.datePassed) : '—',
          doc.dateReceived ? formatDate(doc.dateReceived) : '—'
        ]);

        doc.autoTable({
          startY: yPosition,
          head: [['Document ID', 'Reference Code', 'Subject', 'Type', 'Sender', 'Received By', 'Description', 'Status', 'Document Date', 'Date Received']],
          body: tableData,
          styles: { 
            fontSize: 5.5, 
            cellPadding: 1,
            overflow: 'linebreak',
            cellWidth: 'wrap'
          },
          headStyles: { 
            fillColor: [43, 45, 66], 
            textColor: 255, 
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 6
          },
          alternateRowStyles: { fillColor: [245, 245, 245] },
          columnStyles: {
            0: { cellWidth: 20 },  // Document ID
            1: { cellWidth: 16 },  // Reference Code
            2: { cellWidth: 22 },  // Subject
            3: { cellWidth: 16 },  // Type
            4: { cellWidth: 18 },  // Sender
            5: { cellWidth: 18 },  // Received By
            6: { cellWidth: 24 },  // Description
            7: { cellWidth: 16 },  // Status
            8: { cellWidth: 20 },  // Document Date
            9: { cellWidth: 20 }   // Date Received
          },
          margin: { left: 10, right: 10 },
          tableWidth: 190,
          didDrawPage: (data) => {
            // Footer with page numbers
            const pageCount = doc.internal.getNumberOfPages();
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.text(
              `Page ${data.pageNumber} of ${pageCount}`,
              doc.internal.pageSize.getWidth() / 2,
              doc.internal.pageSize.getHeight() - 10,
              { align: 'center' }
            );
          }
        });

        // Save the PDF
        const fileName = `Document_Report_${formatDate(metadata.startDate)}_to_${formatDate(metadata.endDate)}.pdf`.replace(/\s+/g, '_');
        doc.save(fileName);

        setIsGeneratingPDF(false);
      } catch (err) {
        console.error('Error generating PDF:', err);
        setError('Failed to generate PDF. Please try again. Error: ' + err.message);
        setIsGeneratingPDF(false);
      }
    }, 100);
  };

  const handleDownloadCSV = async () => {
    if (!generatedReport || !reportType) return;

    setIsGeneratingCSV(true);

    try {
      if (reportType === 'document') {
        await apiClient.exportDocumentReportCSV(
          generatedReport.documents,
          generatedReport.metadata
        );
      } else if (reportType === 'property') {
        await apiClient.exportPropertyReportCSV(
          generatedReport.properties,
          generatedReport.icsItems,
          generatedReport.metadata
        );
      } else if (reportType === 'supplies') {
        await apiClient.exportSuppliesReportCSV(
          generatedReport.supplies,
          generatedReport.metadata
        );
      }
      setIsGeneratingCSV(false);
    } catch (err) {
      console.error('Error generating CSV:', err);
      setError('Failed to generate CSV. Please try again.');
      setIsGeneratingCSV(false);
    }
  };

  const handleDownloadPropertyPDF = () => {
    setIsGeneratingPDF(true);

    setTimeout(() => {
      try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'legal' });
        
        const { metadata, summary, observations, parObservations, icsObservations, properties, icsItems } = generatedReport;

        // Determine which document types are included
        const documentTypes = metadata.documentTypes || ['PAR', 'ICS'];
        const showPAR = documentTypes.includes('PAR');
        const showICS = documentTypes.includes('ICS');
        const isBoth = showPAR && showICS;

        const formatDate = (dateString) => {
          if (!dateString) return '—';
          return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          });
        };

        const formatDateTime = (dateString) => {
          if (!dateString) return '—';
          return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        };

        const formatCurrency = (amount) => {
          if (!amount) return 'P0.00';
          return `P${parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        };

        let yPosition = 20;

        // Title
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text('PROPERTIES REPORT', doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += 10;

        // Description
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        const description = `This Property Report presents a comprehensive analysis of properties managed by the ${metadata.departmentName || 'EDPS Office'} during the selected period.`;
        const splitDescription = doc.splitTextToSize(description, 190);
        doc.text(splitDescription, doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += splitDescription.length * 4 + 5;

        // Metadata
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`Report Type: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(metadata.reportType === 'customRange' ? 'Custom Range' : `Annual Report (${metadata.year})`, 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Date Covered: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${formatDate(metadata.startDate)} - ${formatDate(metadata.endDate)}`, 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Date Generated: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(formatDateTime(metadata.generatedDate), 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Generated By: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${metadata.generatedBy} - ${formatRole(metadata.userRole)}`, 55, yPosition);
        yPosition += 10;

        // Report Summary - only for custom range
        if (metadata.reportType !== 'annualReport') {
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('REPORT SUMMARY', 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const summaryText = showPAR && showICS 
          ? `Total Properties: ${summary.total} (ICS: ${summary.icsCount}, PAR: ${summary.parCount})`
          : showPAR 
            ? `Total PAR Properties: ${summary.total}`
            : `Total ICS Properties: ${summary.total}`;
        doc.text(summaryText, 20, yPosition);
        yPosition += 8;

        doc.text(`• ${summary.byStatus['Serviceable'] || 0} properties are Serviceable`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['Unserviceable'] || 0} properties are Unserviceable`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['For Repair'] || 0} properties are For Repair`, 25, yPosition);
        yPosition += 6;
        doc.text(`• ${summary.byStatus['Condemned'] || 0} properties are Condemned`, 25, yPosition);
        yPosition += 10;

        // Observations - Handle both separate and combined
        if (isBoth) {
          // Show separate observations for PAR and ICS
          if (parObservations && parObservations.length > 0) {
            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text('PAR PROPERTY OBSERVATIONS', 20, yPosition);
            yPosition += 8;

            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            parObservations.forEach((observation) => {
              const splitObs = doc.splitTextToSize(`• ${observation}`, 171);
              
              if (yPosition + (splitObs.length * 5) > doc.internal.pageSize.getHeight() - 20) {
                doc.addPage();
                yPosition = 20;
              }
              
              doc.text(splitObs, 25, yPosition);
              yPosition += splitObs.length * 5 + 2;
            });

            yPosition += 5;
          }

          if (icsObservations && icsObservations.length > 0) {
            if (yPosition > doc.internal.pageSize.getHeight() - 40) {
              doc.addPage();
              yPosition = 20;
            }

            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text('ICS PROPERTY OBSERVATIONS', 20, yPosition);
            yPosition += 8;

            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            icsObservations.forEach((observation) => {
              const splitObs = doc.splitTextToSize(`• ${observation}`, 171);
              
              if (yPosition + (splitObs.length * 5) > doc.internal.pageSize.getHeight() - 20) {
                doc.addPage();
                yPosition = 20;
              }
              
              doc.text(splitObs, 25, yPosition);
              yPosition += splitObs.length * 5 + 2;
            });

            yPosition += 5;
          }
        } else {
          // Show single observations section
          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.text('OBSERVATIONS', 20, yPosition);
          yPosition += 8;

          doc.setFontSize(9);
          doc.setFont('helvetica', 'normal');
          if (observations && observations.length > 0) {
            observations.forEach((observation) => {
              const splitObs = doc.splitTextToSize(`• ${observation}`, 171);
              
              if (yPosition + (splitObs.length * 5) > doc.internal.pageSize.getHeight() - 20) {
                doc.addPage();
                yPosition = 20;
              }
              
              doc.text(splitObs, 25, yPosition);
              yPosition += splitObs.length * 5 + 2;
            });
          } else {
            doc.text('No observations available for this report.', 25, yPosition);
            yPosition += 7;
          }

          yPosition += 5;
        }
        } // end if not annualReport

        // PAR Property Details Table - Only if PAR is selected
        if (showPAR) {
          if (yPosition > doc.internal.pageSize.getHeight() - 40) {
            doc.addPage();
            yPosition = 20;
          }

          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.text('PAR PROPERTY DETAILS', 20, yPosition);
          yPosition += 5;

          if (properties && properties.length > 0) {
            // Prepare PAR table data
            const parTableData = properties.map(prop => [
              prop.propertyID,
              prop.parNo || '—',
              prop.propertyName || '—',
              prop.description || '—',
              prop.serialNo || '—',
              prop.quantity || '1',
              prop.unit || '—',
              formatCurrency(prop.unitCost),
              prop.supplier || '—',
              prop.poNo || '—',
              prop.invoiceNo || '—',
              prop.estUsageLife ? `${prop.estUsageLife} yrs` : '—',
              prop.dateAcquired ? formatDate(prop.dateAcquired) : '—',
              prop.status || '—',
              prop.endUserName || '—'
            ]);

            doc.autoTable({
              startY: yPosition,
              head: [['Property ID', 'PAR No', 'Property Name', 'Description', 'Serial No', 'Qty', 'Unit', 'Unit Cost', 'Supplier', 'PO No', 'Invoice No', 'Est. Life', 'Date Acquired', 'Status', 'End User']],
              body: parTableData,
              styles: { 
                fontSize: 6, 
                cellPadding: 1.5,
                overflow: 'linebreak',
                cellWidth: 'wrap'
              },
              headStyles: { 
                fillColor: [43, 45, 66], 
                textColor: 255, 
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 6.5
              },
              alternateRowStyles: { fillColor: [245, 245, 245] },
              columnStyles: {
                0: { cellWidth: 14 },  // Property ID
                1: { cellWidth: 13 },  // PAR No
                2: { cellWidth: 16 },  // Property Name
                3: { cellWidth: 18 },  // Description
                4: { cellWidth: 13 },  // Serial No
                5: { cellWidth: 7  },  // Qty
                6: { cellWidth: 9  },  // Unit
                7: { cellWidth: 14 },  // Unit Cost
                8: { cellWidth: 16 },  // Supplier
                9: { cellWidth: 11 },  // PO No
                10: { cellWidth: 11 }, // Invoice No
                11: { cellWidth: 9  }, // Est. Life
                12: { cellWidth: 14 }, // Date Acquired
                13: { cellWidth: 13 }, // Status
                14: { cellWidth: 14 }  // End User
              },
              margin: { left: 10, right: 10 },
              didDrawPage: (data) => {
                const pageCount = doc.internal.getNumberOfPages();
                doc.setFontSize(8);
                doc.setFont('helvetica', 'normal');
                doc.text(
                  `Page ${data.pageNumber} of ${pageCount}`,
                  doc.internal.pageSize.getWidth() / 2,
                  doc.internal.pageSize.getHeight() - 10,
                  { align: 'center' }
                );
              }
            });
          } else {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'italic');
            doc.text('No PAR properties found for this period.', 20, yPosition);
          }
        }

        // ICS Items Table - Only if ICS is selected
        if (showICS) {
          // Add new page only if both PAR and ICS are shown
          if (showPAR) {
            doc.addPage();
            yPosition = 20;
          } else if (yPosition > doc.internal.pageSize.getHeight() - 40) {
            doc.addPage();
            yPosition = 20;
          }

          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.text('ICS PROPERTY DETAILS', 20, yPosition);
          yPosition += 5;

          if (icsItems && icsItems.length > 0) {
            // Prepare ICS table data
            const icsTableData = icsItems.map(item => [
              item.inventoryItemNumber || '—',
              item.propertyName || '—',
              item.descriptions || '—',
              item.quantity || '—',
              item.unit || '—',
              formatCurrency(item.unitCost),
              formatCurrency(item.totalCost),
              item.status || '—',
              item.endUserName || '—',
              item.createdAt ? formatDate(item.createdAt) : '—'
            ]);

            doc.autoTable({
              startY: yPosition,
              head: [['Inventory #', 'Property Name', 'Description', 'Qty', 'Unit', 'Unit Cost', 'Total Cost', 'Status', 'End User', 'Date Created']],
              body: icsTableData,
              styles: { 
                fontSize: 7, 
                cellPadding: 2,
                overflow: 'linebreak',
                cellWidth: 'wrap'
              },
              headStyles: { 
                fillColor: [91, 33, 182], // Purple color for ICS
                textColor: 255, 
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 8
              },
              alternateRowStyles: { fillColor: [245, 245, 245] },
              columnStyles: {
                0: { cellWidth: 18 },   // Inventory #
                1: { cellWidth: 22 },   // Property Name
                2: { cellWidth: 26 },   // Description
                3: { cellWidth: 9  },   // Qty
                4: { cellWidth: 12 },   // Unit
                5: { cellWidth: 18 },   // Unit Cost
                6: { cellWidth: 18 },   // Total Cost
                7: { cellWidth: 16 },   // Status
                8: { cellWidth: 22 },   // End User
                9: { cellWidth: 18 }    // Date Created
              },
              margin: { left: 10, right: 10 },
              didDrawPage: (data) => {
                const pageCount = doc.internal.getNumberOfPages();
                doc.setFontSize(8);
                doc.setFont('helvetica', 'normal');
                doc.text(
                  `Page ${data.pageNumber} of ${pageCount}`,
                  doc.internal.pageSize.getWidth() / 2,
                  doc.internal.pageSize.getHeight() - 10,
                  { align: 'center' }
                );
              }
            });
          } else {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'italic');
            doc.text('No ICS items found for this period.', 20, yPosition);
          }
        }

        // Save the PDF
        const fileName = `Property_Report_${formatDate(metadata.startDate)}_to_${formatDate(metadata.endDate)}.pdf`.replace(/\s+/g, '_');
        doc.save(fileName);

        setIsGeneratingPDF(false);
      } catch (err) {
        console.error('Error generating property PDF:', err);
        setError('Failed to generate PDF. Please try again. Error: ' + err.message);
        setIsGeneratingPDF(false);
      }
    }, 100);
  };

  const handleDownloadSuppliesPDF = () => {
    setIsGeneratingPDF(true);

    setTimeout(() => {
      try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'legal' });
        
        const { metadata, observations, supplies } = generatedReport;

        const formatDateTime = (dateString) => {
          if (!dateString) return '—';
          return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
        };

        let yPosition = 20;

        // Title
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text('SUPPLIES REPORT', doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += 10;

        // Description
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        const description = `This Supplies Report presents an overview of supply inventory for ${metadata.departmentName} (${metadata.departmentCode}).`;
        const splitDescription = doc.splitTextToSize(description, 171);
        doc.text(splitDescription, doc.internal.pageSize.getWidth() / 2, yPosition, { align: 'center' });
        yPosition += splitDescription.length * 4 + 5;

        // Metadata
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`Department: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${metadata.departmentName} (${metadata.departmentCode})`, 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Date Generated: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(formatDateTime(metadata.generatedDate), 55, yPosition);
        yPosition += 6;

        doc.setFont('helvetica', 'bold');
        doc.text(`Generated By: `, 20, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(`${metadata.generatedBy} - ${formatRole(metadata.userRole)}`, 55, yPosition);
        yPosition += 10;

        // Observations
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('OBSERVATIONS', 20, yPosition);
        yPosition += 8;

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        observations.forEach((observation) => {
          const splitObs = doc.splitTextToSize(`• ${observation}`, 171);
          
          if (yPosition + (splitObs.length * 5) > doc.internal.pageSize.getHeight() - 20) {
            doc.addPage();
            yPosition = 20;
          }
          
          doc.text(splitObs, 25, yPosition);
          yPosition += splitObs.length * 5 + 2;
        });

        yPosition += 5;

        // Supply Items Table
        if (yPosition > doc.internal.pageSize.getHeight() - 40) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('SUPPLY ITEMS', 20, yPosition);
        yPosition += 5;

        if (supplies && supplies.length > 0) {
          const tableData = supplies.map(supply => {
            return [
              supply.category || '—',
              supply.supplyDescription || '—',
              supply.quantity.toString(),
              supply.unit || '—'
            ];
          });

          doc.autoTable({
            startY: yPosition,
            head: [['Category', 'Description', 'Quantity', 'Unit']],
            body: tableData,
            theme: 'grid',
            styles: { 
              fontSize: 8, 
              cellPadding: 2,
              overflow: 'linebreak',
              cellWidth: 'wrap'
            },
            headStyles: { 
              fillColor: [43, 45, 66], 
              textColor: 255, 
              fontStyle: 'bold',
              halign: 'center',
              fontSize: 9
            },
            alternateRowStyles: { fillColor: [245, 245, 245] },
            columnStyles: {
              0: { cellWidth: 50, halign: 'left' },   // Category
              1: { cellWidth: 90, halign: 'left' },   // Description
              2: { cellWidth: 25, halign: 'center' }, // Quantity
              3: { cellWidth: 25, halign: 'center' }  // Unit
            },
            margin: { left: 10, right: 10 },
            tableWidth: 190,
            didDrawPage: (data) => {
              const pageCount = doc.internal.getNumberOfPages();
              doc.setFontSize(8);
              doc.setFont('helvetica', 'normal');
              doc.text(
                `Page ${data.pageNumber} of ${pageCount}`,
                doc.internal.pageSize.getWidth() / 2,
                doc.internal.pageSize.getHeight() - 10,
                { align: 'center' }
              );
            }
          });
        } else {
          doc.setFontSize(10);
          doc.setFont('helvetica', 'italic');
          doc.text('No supplies found for this department.', 20, yPosition);
        }

        // Save the PDF
        const fileName = `Supplies_Report_${metadata.departmentCode}_${new Date().toISOString().split('T')[0]}.pdf`.replace(/\s+/g, '_');
        doc.save(fileName);

        setIsGeneratingPDF(false);
      } catch (err) {
        console.error('Error generating supplies PDF:', err);
        setError('Failed to generate PDF. Please try again. Error: ' + err.message);
        setIsGeneratingPDF(false);
      }
    }, 100);
  };

  const handleGeneratePropertyReport = async (reportData) => {
    setIsGeneratingReport(true);
    setError(null);
    setGeneratedReport(null);
    setReportType(null);

    try {
      const response = await apiClient.generatePropertyReport({
        ...reportData,
        userID: parseInt(userID)
      });

      if (response.success) {
        setGeneratedReport(response.report);
        setReportType('property');
        setIsPropertyReportModalOpen(false);
      } else {
        setError(response.error || 'Failed to generate property report');
      }
    } catch (err) {
      console.error('Error generating property report:', err);
      setError('Failed to generate property report. Please try again.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleGenerateSuppliesReport = async (reportData) => {
    setIsGeneratingReport(true);
    setError(null);
    setGeneratedReport(null);
    setReportType(null);

    try {
      const response = await apiClient.generateSuppliesReport({
        ...reportData,
        userID: parseInt(userID)
      });

      if (response.success) {
        setGeneratedReport(response.report);
        setReportType('supplies');
        setIsSuppliesReportModalOpen(false);
      } else {
        setError(response.error || 'Failed to generate supplies report');
      }
    } catch (err) {
      console.error('Error generating supplies report:', err);
      setError('Failed to generate supplies report. Please try again.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // Define report buttons based on role
  const getReportButtons = () => {
    const canViewDocuments = ["superadmin", "admin", "documentManager", "documentViewer"].includes(userRole);
    const canViewProperties = ["superadmin", "admin", "propertyCustodian", "propertyViewer"].includes(userRole);

    const buttons = [];

    if (canViewDocuments) {
      buttons.push({
        id: 1,
        title: "Generate Document Report",
        icon: GenerateDocumentReport,
        onClick: () => setIsDocumentReportModalOpen(true),
      });
    }

    if (canViewProperties) {
      buttons.push({
        id: 2,
        title: "Generate Property Report",
        icon: GeneratePropertyReport,
        onClick: () => setIsPropertyReportModalOpen(true),
      });
    }

    // Supplies report for superadmin, admin, propertyCustodian, propertyViewer
    const canViewSupplies = ["superadmin", "admin", "propertyCustodian", "propertyViewer"].includes(userRole);
    if (canViewSupplies) {
      buttons.push({
        id: 4,
        title: "Generate Supplies Report",
        icon: GenerateSuppliesReport,
        onClick: () => setIsSuppliesReportModalOpen(true),
      });
    }

    return buttons;
  };

  const reportButtons = getReportButtons();

  // Get department info from localStorage
  const departmentName = localStorage.getItem('departmentName') || '';
  const departmentCode = localStorage.getItem('departmentCode') || '';

  return (
    <div className="flex min-h-screen bg-gray-50 overflow-hidden">
      {/* Side Navigation */}
      <SideNav isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 w-full lg:ml-64 overflow-x-hidden">
        {/* Mobile Header with Hamburger, Title, and Profile */}
        <div className="lg:hidden mb-4 flex items-center justify-between">
          <button
            onClick={toggleMenu}
            className="text-main hover:bg-gray-200 rounded-lg p-2 transition cursor-pointer"
            aria-label="Open menu"
          >
            <HiMenu className="text-3xl" />
          </button>
          <div className="flex flex-col items-center">
            {departmentName && (
              <p className="text-xs text-gray-500 uppercase tracking-wider">{departmentName} ({departmentCode})</p>
            )}
            <p className="text-lg sm:text-xl tracking-widest font-semibold text-main">REPORTS</p>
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
            <p className="tracking-widest text-2xl font-semibold text-main whitespace-nowrap">REPORTS</p>
          </div>
          <div className="w-64 shrink-0 flex justify-end">
            <Profile />
          </div>
        </div>

        {/* Report Buttons or Generated Report */}
        {!generatedReport ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] px-4">
            {isGeneratingReport ? (
              <div className="flex flex-col items-center gap-4">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-main"></div>
                <p className="text-lg font-semibold text-main uppercase tracking-wide">
                  Generating Report...
                </p>
                <p className="text-sm text-gray-600">
                  Please wait while we process your data
                </p>
              </div>
            ) : (
              <>
                {/* Header Section */}
                <div className="mb-10 text-center">
                  <h2 className="text-2xl font-bold text-main uppercase tracking-wide">
                    Select a Report Type
                  </h2>
                </div>

                {error && (
                  <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 rounded max-w-2xl">
                    <p className="font-semibold text-sm">Error</p>
                    <p className="text-sm mt-1">{error}</p>
                  </div>
                )}

                {/* Report Cards Grid */}
                <div className={`grid gap-10 ${
                  reportButtons.length === 1 
                    ? 'grid-cols-1 max-w-lg' 
                    : reportButtons.length === 2 
                    ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl' 
                    : reportButtons.length === 3
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-7xl'
                    : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 max-w-[90rem]'
                }`}>
                  {reportButtons.map((report) => (
                    <button
                      key={report.id}
                      onClick={report.onClick}
                      className="group relative bg-white rounded-xl border-2 border-gray-200 p-14 hover:border-main hover:shadow-xl transition-all duration-300 text-left overflow-hidden cursor-pointer"
                    >
                      {/* Decorative gradient background on hover */}
                      <div className="absolute inset-0 bg-gradient-to-br from-main/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                      
                      {/* Content */}
                      <div className="relative z-10 flex flex-col items-center text-center">
                        {/* Icon Container */}
                        <div className="w-52 h-52 mb-8 flex items-center justify-center rounded-full bg-gray-50 group-hover:bg-main/10 transition-colors duration-300">
                          <img
                            src={report.icon}
                            alt={report.title}
                            className="w-48 h-48 object-contain transform group-hover:scale-110 transition-transform duration-300"
                          />
                        </div>
                        
                        {/* Title */}
                        <h3 className="text-xl font-bold text-gray-800 group-hover:text-main transition-colors duration-300 uppercase tracking-wide">
                          {report.title.replace('Generate ', '')}
                        </h3>
                        
                        {/* Arrow indicator */}
                        <div className="mt-5 flex items-center gap-2 text-base text-gray-400 group-hover:text-main transition-colors duration-300">
                          <span>Generate</span>
                          <svg className="w-5 h-5 transform group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {reportType === 'document' && (
              <DocumentReportDisplay 
                report={generatedReport}
                onDownloadPDF={handleDownloadPDF}
                isGeneratingPDF={isGeneratingPDF}
                onDownloadCSV={handleDownloadCSV}
                isGeneratingCSV={isGeneratingCSV}
                onClear={handleClearReport}
              />
            )}
            {reportType === 'property' && (
              <PropertyReportDisplay 
                report={generatedReport}
                onDownloadPDF={handleDownloadPDF}
                isGeneratingPDF={isGeneratingPDF}
                onDownloadCSV={handleDownloadCSV}
                isGeneratingCSV={isGeneratingCSV}
                onClear={handleClearReport}
              />
            )}
            {reportType === 'supplies' && (
              <SuppliesReportDisplay 
                report={generatedReport}
                onDownloadPDF={handleDownloadPDF}
                isGeneratingPDF={isGeneratingPDF}
                onDownloadCSV={handleDownloadCSV}
                isGeneratingCSV={isGeneratingCSV}
                onClear={handleClearReport}
              />
            )}
          </div>
        )}
        
        {/* Document Report Modal */}
        <GenerateDocumentReportModal 
          isOpen={isDocumentReportModalOpen}
          onClose={() => setIsDocumentReportModalOpen(false)}
          onSubmit={handleGenerateDocumentReport}
        />

        {/* Property Report Modal */}
        <GeneratePropertyReportModal 
          isOpen={isPropertyReportModalOpen}
          onClose={() => setIsPropertyReportModalOpen(false)}
          onSubmit={handleGeneratePropertyReport}
        />

        {/* Supplies Report Modal */}
        <GenerateSuppliesReportModal 
          isOpen={isSuppliesReportModalOpen}
          onClose={() => setIsSuppliesReportModalOpen(false)}
          onSubmit={handleGenerateSuppliesReport}
        />
      </main>
    </div>
  );
}