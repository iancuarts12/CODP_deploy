/**
 * Helper functions to easily integrate version history into existing endpoints
 * 
 * Usage:
 * 1. Import: import { trackDocumentChange, trackPropertyChange } from './integrateVersionHistory.js';
 * 2. Call after successful DB operation
 */

import { createDocumentVersion, createPropertyVersion } from './versionHistory.js';

/**
 * Track document changes - call this after any document modification
 * @param {Object} connection - Database connection
 * @param {string} docID - Document ID
 * @param {string} changeType - 'CREATE', 'UPDATE', 'STATUS_CHANGE', 'ARCHIVE'
 * @param {string} changeReason - Description of the change
 * @param {number} userID - User who made the change
 */
export const trackDocumentChange = async (connection, docID, changeType, changeReason, userID) => {
  try {
    await createDocumentVersion(connection, docID, changeType, changeReason, userID);
    console.log(`✓ Document version tracked: ${docID} - ${changeType}`);
  } catch (error) {
    console.error('Failed to track document version:', error);
    // Don't throw - version tracking failure shouldn't break the main operation
  }
};

/**
 * Track property changes - call this after any property modification
 * @param {Object} connection - Database connection
 * @param {string} propertyID - Property ID
 * @param {string} changeType - 'CREATE', 'UPDATE', 'TRANSFER', 'STATUS_CHANGE', 'CONDEMN'
 * @param {string} changeReason - Description of the change
 * @param {number} userID - User who made the change
 */
export const trackPropertyChange = async (connection, propertyID, changeType, changeReason, userID) => {
  try {
    await createPropertyVersion(connection, propertyID, changeType, changeReason, userID);
    console.log(`✓ Property version tracked: ${propertyID} - ${changeType}`);
  } catch (error) {
    console.error('Failed to track property version:', error);
    // Don't throw - version tracking failure shouldn't break the main operation
  }
};

/**
 * Get user ID from request headers
 * @param {Object} req - Express request object
 * @returns {number} User ID
 */
export const getUserIDFromRequest = (req) => {
  return parseInt(req.headers['x-user-id']) || 1;
};

/**
 * Example usage in your endpoints:
 * 
 * // In document creation endpoint:
 * app.post('/documents', async (req, res) => {
 *   const connection = await pool.getConnection();
 *   try {
 *     // ... your existing code to insert document ...
 *     
 *     // Track version
 *     const userID = getUserIDFromRequest(req);
 *     await trackDocumentChange(connection, docID, 'CREATE', 'Initial document creation', userID);
 *     
 *     connection.release();
 *     res.json({ success: true });
 *   } catch (error) {
 *     connection.release();
 *     res.status(500).json({ error: error.message });
 *   }
 * });
 * 
 * // In document update endpoint:
 * app.put('/documents/:docID', async (req, res) => {
 *   const connection = await pool.getConnection();
 *   try {
 *     // Track version BEFORE updating
 *     const userID = getUserIDFromRequest(req);
 *     await trackDocumentChange(connection, docID, 'UPDATE', 'Document details updated', userID);
 *     
 *     // ... your existing code to update document ...
 *     
 *     connection.release();
 *     res.json({ success: true });
 *   } catch (error) {
 *     connection.release();
 *     res.status(500).json({ error: error.message });
 *   }
 * });
 */
