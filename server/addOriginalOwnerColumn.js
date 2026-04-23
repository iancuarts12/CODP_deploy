// Migration script to add originalOwner column to transferassetproperty table
require('dotenv').config();
const mysql = require('mysql2/promise');

async function addOriginalOwnerColumn() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'edpdatabase'
  });

  try {
    console.log('Adding originalOwner column to transferassetproperty table...');
    
    // Check if column already exists
    const [columns] = await connection.query(
      `SHOW COLUMNS FROM transferassetproperty LIKE 'originalOwner'`
    );

    if (columns.length > 0) {
      console.log('Column originalOwner already exists!');
      return;
    }

    // Add the column
    await connection.query(
      `ALTER TABLE transferassetproperty 
       ADD COLUMN originalOwner VARCHAR(255) DEFAULT NULL AFTER transferUserID`
    );

    console.log('✓ Successfully added originalOwner column!');
  } catch (error) {
    console.error('Error adding column:', error);
    throw error;
  } finally {
    await connection.end();
  }
}

addOriginalOwnerColumn()
  .then(() => {
    console.log('Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
