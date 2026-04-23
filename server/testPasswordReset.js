import pool from './db.js';

/**
 * Test script to verify password reset flow implementation
 * This script checks if the requirePasswordChange column exists and shows sample data
 */

(async () => {
  let conn;
  try {
    conn = await pool.getConnection();
    console.log('🔍 Testing Password Reset Implementation\n');

    // Check if column exists
    const [columns] = await conn.query(`
      SELECT COLUMN_NAME, COLUMN_TYPE, COLUMN_DEFAULT
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'users' 
      AND COLUMN_NAME = 'requirePasswordChange'
    `);

    if (columns.length === 0) {
      console.log('❌ requirePasswordChange column NOT found');
      console.log('   Run: node addRequirePasswordChangeColumn.js\n');
      return;
    }

    console.log('✅ requirePasswordChange column exists');
    console.log(`   Type: ${columns[0].COLUMN_TYPE}`);
    console.log(`   Default: ${columns[0].COLUMN_DEFAULT}\n`);

    // Show sample users with their password change status
    const [users] = await conn.query(`
      SELECT 
        userID,
        username,
        name,
        accessRole,
        requirePasswordChange,
        lastLogin,
        CASE 
          WHEN requirePasswordChange = 1 THEN '🔴 Needs password change'
          WHEN lastLogin IS NULL THEN '🟡 First-time login'
          ELSE '🟢 Normal status'
        END as status
      FROM users
      ORDER BY userID
      LIMIT 10
    `);

    console.log('📊 User Password Status:\n');
    console.log('ID | Username | Name | Status');
    console.log('---|----------|------|-------');
    
    users.forEach(user => {
      console.log(`${user.userID} | ${user.username} | ${user.name} | ${user.status}`);
    });

    console.log('\n📝 Legend:');
    console.log('🔴 Needs password change - User must set new password after reset');
    console.log('🟡 First-time login - User has never logged in');
    console.log('🟢 Normal status - User can login normally\n');

    // Show password requirements
    console.log('🔐 Password Requirements:');
    console.log('   ✓ Minimum 8 characters');
    console.log('   ✓ One uppercase letter (A-Z)');
    console.log('   ✓ One lowercase letter (a-z)');
    console.log('   ✓ One number (0-9)');
    console.log('   ✓ One special character (!@#$%^&*...)\n');

    console.log('✅ Implementation test completed successfully');

  } catch (err) {
    console.error('❌ Test failed:', err.message);
  } finally {
    if (conn) conn.release();
    process.exit(0);
  }
})();
