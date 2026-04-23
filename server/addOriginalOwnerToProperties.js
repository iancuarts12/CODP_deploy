// Migration script to add originalOwner column to properties table
require('dotenv').config();
const mysql = require('mysql2/promise');

async function addOriginalOwnerToProperties() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'edpdatabase'
  });

  try {
    console.log('Adding originalOwner column to properties table...');
    
    // Check if column already exists
    const [columns] = await connection.query(
      `SHOW COLUMNS FROM properties LIKE 'originalOwner'`
    );

    if (columns.length > 0) {
      console.log('Column originalOwner already exists!');
      return;
    }

    // Add the column after endUserID
    await connection.query(
      `ALTER TABLE properties 
       ADD COLUMN originalOwner VARCHAR(255) DEFAULT NULL AFTER endUserID`
    );

    console.log('✓ Successfully added originalOwner column to properties table!');
    
    // Update existing properties: set originalOwner = endUserID for properties that don't have it
    console.log('Updating existing properties with originalOwner...');
    await connection.query(
      `UPDATE properties SET originalOwner = endUserID WHERE originalOwner IS NULL`
    );
    console.log('✓ Updated existing properties!');
    
  } catch (error) {
    console.error('Error adding column:', error);
    throw error;
  } finally {
    await connection.end();
  }
}

addOriginalOwnerToProperties()
  .then(() => {
    console.log('Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
