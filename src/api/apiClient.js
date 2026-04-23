// API Client Helper with Department Headers

// Empty string = relative URLs, works regardless of IP or port
export const API_BASE = '';

const getHeaders = () => {
  return {
    'Content-Type': 'application/json',
    'x-user-id': localStorage.getItem('userID') || '',
    'x-user-role': localStorage.getItem('userRole') || '',
    'x-department-id': localStorage.getItem('departmentID') || '',
  };
};

export const apiClient = {
  get: async (url) => {
    const response = await fetch(url, {
      headers: getHeaders(),
    });
    return response;
  },

  post: async (url, data) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return response;
  },

  put: async (url, data) => {
    const response = await fetch(url, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return response;
  },

  delete: async (url) => {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return response;
  },

  // Logs API
  getLogs: async () => {
    const response = await fetch(`${API_BASE}/logs`, {
      headers: getHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch logs: ${response.statusText}`);
    }
    return response.json();
  },

  // Profile Photo API
  updateProfilePhoto: async (userID, file) => {
    const formData = new FormData();
    formData.append('photo', file);

    const response = await fetch(`${API_BASE}/users/${userID}/photo`, {
      method: 'PUT',
      headers: {
        'x-user-id': localStorage.getItem('userID') || '',
        'x-user-role': localStorage.getItem('userRole') || '',
        'x-department-id': localStorage.getItem('departmentID') || '',
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update photo');
    }

    return response.json();
  },

  // Report Generation APIs
  generateDocumentReport: async (reportData) => {
    const response = await fetch(`${API_BASE}/reports/documents/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(reportData),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate document report');
    }

    return response.json();
  },

  generateSuppliesReport: async (reportData) => {
    const response = await fetch(`${API_BASE}/reports/supplies/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(reportData),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate supplies report');
    }

    return response.json();
  },

  exportDocumentReportCSV: async (documents, metadata) => {
    const response = await fetch(`${API_BASE}/reports/documents/export-csv`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ documents, metadata }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to export CSV');
    }

    // Get the blob from response
    const blob = await response.blob();
    
    // Create download link
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Document_Report_${metadata.startDate}_to_${metadata.endDate}.csv`.replace(/\s+/g, '_');
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  // Property Report APIs
  generatePropertyReport: async (reportData) => {
    const response = await fetch(`${API_BASE}/reports/properties/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(reportData),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate property report');
    }

    return response.json();
  },

  exportPropertyReportCSV: async (properties, icsItems, metadata) => {
    const response = await fetch(`${API_BASE}/reports/properties/export-csv`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ properties, icsItems, metadata }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to export property CSV');
    }

    // Get the blob from response
    const blob = await response.blob();
    
    // Create download link
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Property_Report_${metadata.startDate}_to_${metadata.endDate}.csv`.replace(/\s+/g, '_');
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  exportSuppliesReportCSV: async (supplies, metadata) => {
    const response = await fetch(`${API_BASE}/reports/supplies/export-csv`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ supplies, metadata }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to export supplies CSV');
    }

    // Get the blob from response
    const blob = await response.blob();
    
    // Create download link
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Supplies_Report_${metadata.departmentCode}_${new Date().toISOString().split('T')[0]}.csv`.replace(/\s+/g, '_');
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};
