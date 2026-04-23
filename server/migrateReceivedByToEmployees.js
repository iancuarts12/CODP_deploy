/**
 * Migration script to convert receivedByUserInternalID from user IDs to employee IDs
 * This allows the "Received By" field to include ALL employees, not just those with user accounts
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'edpdatabase',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

async function migrateReceivedBy() {
  const connection = await pool.getConnection();
  
  try {
    console.log('Starting migration: Converting receivedByUserInternalID from user IDs to employee IDs...\n');
    
    // Get all documents with receivedByUserInternalID
    const [documents] = await connection.query(
      `SELECT id, docID, receivedByUserInternalID 
       FROM documents 
       WHERE receivedByUserInternalID IS NOT NULL`
    );
    
    console.log(`Found ${documents.length} documents with receivedByUserInternalID set\n`);
    
    let successCount = 0;
    let failCount = 0;
    let alreadyEmployeeCount = 0;
    
    for (const doc of documents) {
      const userID = doc.receivedByUserInternalID;
      
      // Check if this ID is a user ID or already an employee ID
      const [users] = await connection.query(
        `SELECT employeeInternalID FROM users WHERE id = ?`,
        [userID]
      );
      
      if (users.length > 0) {
        // It's a user ID - convert to employee ID
        const employeeID = users[0].employeeInternalID;
        
        if (employeeID) {
          await connection.query(
            `UPDATE documents SET receivedByUserInternalID = ? WHERE id = ?`,
            [employeeID, doc.id]
          );
          console.log(`✓ Document ${doc.docID}: Converted user ID ${userID} → employee ID ${employeeID}`);
          successCount++;
        } else {
          console.log(`✗ Document ${doc.docID}: User ${userID} has no linked employee`);
          failCount++;
        }
      } else {
        // Check if it's already an employee ID
        const [employees] = await connection.query(
          `SELECT id FROM employeemanagement WHERE id = ?`,
          [userID]
        );
        
        if (employees.length > 0) {
          console.log(`→ Document ${doc.docID}: Already has employee ID ${userID}`);
          alreadyEmployeeCount++;
        } else {
          console.log(`✗ Document ${doc.docID}: ID ${userID} not found in users or employees`);
          failCount++;
        }
      }
    }
    
    console.log('\n=== Migration Summary ===');
    console.log(`Total documents processed: ${documents.length}`);
    console.log(`Successfully converted: ${successCount}`);
    console.log(`Already employee IDs: ${alreadyEmployeeCount}`);
    console.log(`Failed/Invalid: ${failCount}`);
    console.log('\nMigration complete!');
    
  } catch (error) {
    console.error('Migration error:', error);
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

// Run migration
migrateReceivedBy()
  .then(() => {
    console.log('\nAll done!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
