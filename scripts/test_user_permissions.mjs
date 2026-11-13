import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

async function testUserCreationSecurity() {
  console.log('===============================================================');
  console.log('   TESTING USER CREATION SECURITY & SUPER ADMIN ENFORCEMENT    ');
  console.log('===============================================================\n');

  // Load existing super admin from DB
  const db = new DatabaseSync('data/tombfinder.db');
  const superAdmin = db.prepare("SELECT * FROM users WHERE role = 'Super Admin'").get();
  console.log('Found Super Admin:', superAdmin?.email);

  // 1. Test Unauthenticated / Staff User trying to create a user -> MUST FAIL (403)
  console.log('\n[Test 1] Attempting to create user with Staff / Unauthorized identity...');
  try {
    const res = await fetch('http://localhost:3000/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': 'staff.member@tombfinder.com'
      },
      body: JSON.stringify({
        name: 'Unauthorized User',
        email: 'unauth@tombfinder.com',
        password: 'Password123!',
        role: 'Staff',
        requester_email: 'staff.member@tombfinder.com'
      })
    });

    const status = res.status;
    const data = await res.json().catch(() => ({}));
    console.log(`Status: ${status}, Response:`, data);

    if (status === 403 && data.error?.includes('Super Admin')) {
      console.log('✅ PASSED: Unauthorized user creation was blocked with 403 Forbidden!');
    } else {
      console.error('❌ FAILED: Request was not blocked properly.');
    }
  } catch (err) {
    console.error('Network error testing endpoint:', err.message);
  }

  // 2. Test Super Admin creating a staff user -> MUST SUCCEED (200)
  console.log('\n[Test 2] Attempting to create user as Super Admin...');
  const testStaffEmail = `test.staff.${Date.now()}@tombfinder.com`;
  try {
    const res = await fetch('http://localhost:3000/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': superAdmin.email
      },
      body: JSON.stringify({
        name: 'Test Staff',
        email: testStaffEmail,
        password: 'Password123!',
        role: 'Staff',
        requester_email: superAdmin.email
      })
    });

    const status = res.status;
    const data = await res.json().catch(() => ({}));
    console.log(`Status: ${status}, Response:`, data.email, data.role);

    if (status === 200 && data.email === testStaffEmail) {
      console.log('✅ PASSED: Super Admin successfully created a new staff user!');
      
      // Clean up test staff user
      console.log('\n[Test 3] Cleaning up test staff user as Super Admin...');
      const delRes = await fetch(`http://localhost:3000/api/users/${data.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': superAdmin.email
        }
      });
      console.log(`Delete Status: ${delRes.status}`);
      if (delRes.ok) console.log('✅ Test staff user cleaned up.');
    } else {
      console.error('❌ FAILED: Super admin creation failed:', data);
    }
  } catch (err) {
    console.error('Network error testing endpoint:', err.message);
  }

  console.log('\n===============================================================');
  console.log('   VERIFICATION COMPLETE                                       ');
  console.log('===============================================================');
}

testUserCreationSecurity().catch(console.error);

