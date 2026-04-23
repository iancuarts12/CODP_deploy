import bcrypt from 'bcrypt';
import pool from './db.js';

async function createSuperAdmin() {
  try {
    console.log('Creating superadmin account...\n');

    // Step 1: Add superadmin role to enum (if not already added)
    console.log('Step 1: Adding superadmin role to users table...');
    await pool.query(`
      ALTER TABLE users 
      MODIFY COLUMN accessRole ENUM('superadmin','admin','documentManager','documentViewer','propertyCustodian','propertyViewer','custom') NOT NULL DEFAULT 'custom'
    `);
    console.log('✓ Superadmin role added\n');

    // Step 2: Create superadmin employee
    console.log('Step 2: Creating superadmin employee...');
    const [employeeResult] = await pool.query(`
      INSERT INTO employeemanagement (employeeID, departmentID, firstName, lastName, position, contactNumber, employeeStatus, createdAt, updatedAt)
      VALUES ('00-0000-0000', 1, 'Super', 'Admin', 'System Administrator', '+639000000000', 'Active', NOW(), NOW())
      ON DUPLICATE KEY UPDATE employeeID = employeeID
    `);
    
    // Get the employee internal ID
    const [employee] = await pool.query(`
      SELECT id FROM employeemanagement WHERE employeeID = '00-0000-0000' LIMIT 1
    `);
    const employeeInternalID = employee[0].id;
    console.log(`✓ Superadmin employee created with internal ID: ${employeeInternalID}\n`);

    // Step 3: Hash the password
    console.log('Step 3: Hashing password...');
    const password = 'superadmin123'; // Default password
    const passwordHash = await bcrypt.hash(password, 10);
    console.log('✓ Password hashed\n');

    // Step 4: Create superadmin user
    console.log('Step 4: Creating superadmin user account...');
    const [userResult] = await pool.query(`
      INSERT INTO users (employeeInternalID, departmentID, username, passwordHash, requirePasswordChange, accessRole, userStatus, name, createdAt, updatedAt)
      VALUES (?, 1, 'superadmin', ?, 1, 'superadmin', 'Active', 'Super Admin', NOW(), NOW())
      ON DUPLICATE KEY UPDATE username = username
    `, [employeeInternalID, passwordHash]);
    
    // Get the user internal ID
    const [user] = await pool.query(`
      SELECT id FROM users WHERE username = 'superadmin' LIMIT 1
    `);
    const userInternalID = user[0].id;
    console.log(`✓ Superadmin user created with internal ID: ${userInternalID}\n`);

    // Step 5: Grant all permissions
    console.log('Step 5: Granting all permissions...');
    const [permissions] = await pool.query('SELECT id FROM permissions');
    
    for (const permission of permissions) {
      await pool.query(`
        INSERT INTO user_permissions (userInternalID, permissionID, isGranted)
        VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE isGranted = 1
      `, [userInternalID, permission.id]);
    }
    console.log(`✓ Granted ${permissions.length} permissions\n`);

    // Verification
    console.log('='.repeat(60));
    console.log('SUPERADMIN ACCOUNT CREATED SUCCESSFULLY!');
    console.log('='.repeat(60));
    console.log('\nLogin Credentials:');
    console.log('  Username: superadmin');
    console.log('  Password: superadmin123');
    console.log('\n⚠️  IMPORTANT: Change this password after first login!\n');
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('Error creating superadmin:', error);
    
    // If error is about enum already having superadmin, that's okay
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry')) {
      console.log('\n⚠️  Superadmin account already exists!');
      console.log('If you need to reset the password, use the password reset feature.\n');
    }
    
    process.exit(1);
  }
}

createSuperAdmin();
