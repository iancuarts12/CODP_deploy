// Version History API Routes
import express from 'express';
import { getDocumentVersionHistory, getPropertyVersionHistory } from './versionHistory.js';

const router = express.Router();

/**
 * GET /api/versions/documents/:docID
 * Get version history for a document
 */
router.get('/documents/:docID', async (req, res) => {
  try {
    const { docID } = req.params;
    const versions = await getDocumentVersionHistory(docID);
    res.json({ success: true, versions });
  } catch (error) {
    console.error('❌ Get document versions error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve document version history' });
  }
});

/**
 * GET /api/versions/properties/:propertyID
 * Get version history for a property
 */
router.get('/properties/:propertyID', async (req, res) => {
  try {
    const { propertyID } = req.params;
    const versions = await getPropertyVersionHistory(propertyID);
    res.json({ success: true, versions });
  } catch (error) {
    console.error('❌ Get property versions error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve property version history' });
  }
});

export default router;
