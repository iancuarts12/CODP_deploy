import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'edpdatabase'
});

(async () => {
  try {
    const conn = await pool.getConnection();
    
    // Check users table
    const [usersDesc] = await conn.query('DESCRIBE users');
    console.log('\n=== USERS TABLE ===');
    usersDesc.forEach(col => console.log(`${col.Field}: ${col.Type}`));
    
    // Check if employeemanagement table exists
    try {
      const [empDesc] = await conn.query('DESCRIBE employeemanagement');
      console.log('\n=== EMPLOYEEMANAGEMENT TABLE ===');
      empDesc.forEach(col => console.log(`${col.Field}: ${col.Type}`));
    } catch(e) {
      console.log('\nemployeemanagement table does not exist');
    }
    
    // Show sample data
    const [users] = await conn.query('SELECT * FROM users LIMIT 1');
    console.log('\n=== SAMPLE USER ===');
    console.log(users[0]);
    
    conn.release();
  } catch(e) {
    console.error('Error:', e.message);
  }
})();
