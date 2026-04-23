import pool from './db.js';

async function migrateICSInventoryNumber() {
  console.log('🔄 Starting ICS inventory number migration...');
  
  try {
    const connection = await pool.getConnection();
    
    // Change inventoryItemNumber from INT to VARCHAR
    console.log('📝 Altering inventoryItemNumber column to VARCHAR(50)...');
    await connection.query(`
      ALTER TABLE ICS MODIFY COLUMN inventoryItemNumber VARCHAR(50) DEFAULT NULL
    `);
    
    connection.release();
    console.log('✅ Migration completed successfully!');
    console.log('   inventoryItemNumber can now store alphanumeric values like "2026-XASDAW"');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

migrateICSInventoryNumber();
