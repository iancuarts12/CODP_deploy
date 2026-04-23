import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'edpdatabase'
});

(async () => {
  try {
    // Generate hash
    const hash = await bcrypt.hash('admin123', 10);
    console.log('Generated hash:', hash);
    
    // Test the hash
    const isValid = await bcrypt.compare('admin123', hash);
    console.log('Test compare result:', isValid);
    
    // Update database
    const conn = await pool.getConnection();
    await conn.query('UPDATE users SET passwordHash = ? WHERE username = ?', [hash, 'admin']);
    console.log('Password updated in database');
    
    // Verify update
    const [users] = await conn.query('SELECT username, passwordHash FROM users WHERE username = ?', ['admin']);
    console.log('Stored hash:', users[0].passwordHash);
    
    // Test the stored hash
    const storedIsValid = await bcrypt.compare('admin123', users[0].passwordHash);
    console.log('Stored hash compare result:', storedIsValid);
    
    conn.release();
  } catch(e) {
    console.error('Error:', e.message);
  }
})();
