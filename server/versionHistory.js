// Version History Helper Functions - ID-based Versioning (e.g., DOCU-2020-JG3NHO.2)
import pool from './db.js';

/**
 * Get document version history from main documents table
 * Finds all versions by matching base ID and includes version history records
 */
export const getDocumentVersionHistory = async (docID) => {
  try {
    const baseDocID = docID.includes('.') ? docID.split('.')[0] : docID;
    const connection = await pool.getConnection();
    
    // Get both the main document and version history records
    // Note: receivedByUserInternalID now stores employee internal ID
    const [versions] = await connection.query(
      `SELECT d.*, 
              CONCAT(e.firstName, ' ', e.lastName) as receivedByName,
              e.firstName as receivedByFirstName,
              e.lastName as receivedByLastName
       FROM documents d
       LEFT JOIN employeemanagement e ON d.receivedByUserInternalID = e.id
       WHERE d.docID = ? OR d.docID LIKE ?
       ORDER BY d.versionNumber ASC`,
      [baseDocID, `${baseDocID}-v%`]
    );

    // Process versions to ensure proper numbering
    const processedVersions = versions.map(v => {
      // Use the versionNumber field from database, fallback to 1 if not set
      const versionNumber = v.versionNumber || 1;
      return { ...v, versionNumber };
    }).sort((a, b) => b.versionNumber - a.versionNumber); // Sort descending (newest first)

    connection.release();
    return processedVersions;
  } catch (error) {
    console.error('  ❌ Get document version history error:', error);
    throw error;
  }
};

/**
 * Get property version history from main properties table
 * Finds all versions by matching base ID (e.g., PROP-001, PROP-001-v2, etc.)
 */
export const getPropertyVersionHistory = async (propertyID) => {
  try {
    const basePropertyID = propertyID.includes('-v') ? propertyID.split('-v')[0] : propertyID.split('.')[0]; // Get base ID without version suffix
    const connection = await pool.getConnection();
    
    const [versions] = await connection.query(
      `SELECT p.*,
        CONCAT(e.firstName, ' ', e.lastName) as endUserName,
        e.position as endUserPosition
       FROM properties p
       LEFT JOIN employeemanagement e ON p.endEmployeeInternalID = e.id
       WHERE p.propertyID = ? OR p.propertyID LIKE ?
       ORDER BY p.versionNumber ASC`,
      [basePropertyID, `${basePropertyID}-v%`]
    );

    // Use the versionNumber field from database directly (like documents do)
    const processedVersions = versions.map(v => {
      const versionNumber = v.versionNumber || 1;
      // For the main record (no -v suffix), use updatedAt as the display date
      const isMainRecord = !v.propertyID.includes('-v');
      const displayDate = isMainRecord ? (v.updatedAt || v.createdAt) : v.createdAt;
      return { ...v, versionNumber, createdAt: displayDate };
    }).sort((a, b) => b.versionNumber - a.versionNumber); // Sort descending (newest first)

    connection.release();
    return processedVersions;
  } catch (error) {
    console.error('  ❌ Get property version history error:', error);
    throw error;
  }
};
