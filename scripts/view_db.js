const fs = require('fs');
const path = require('path');
const db = require('../db');

async function showDb() {
  console.log('\n===============================================================');
  console.log('📋  FIT_NESSBYMK PORTAL - CURRENT CLIENT DATABASE');
  console.log('===============================================================\n');

  try {
    const data = await db.getAllClients();
    const clients = data.clients || [];

    console.log(`Storage Engine: ${data.storage.toUpperCase()}`);
    console.log(`Total Records:  ${clients.length}\n`);

    if (clients.length === 0) {
      console.log('No client intake records found.');
      return;
    }

    const tableData = clients.map(c => ({
      ID: c.id,
      Name: c.full_name,
      Phone: c.phone,
      Goal: c.fitness_goal,
      Weight: `${c.current_weight || '-'} kg -> ${c.target_weight || '-'} kg`,
      Mode: c.training_mode || 'Online',
      Status: c.status || 'New Lead',
      Date: c.created_at ? new Date(c.created_at).toLocaleDateString() : '-'
    }));

    console.table(tableData);

    console.log('\n--- Latest Submission Details ---');
    const latest = clients[0];
    console.log(`Name:        ${latest.full_name}`);
    console.log(`Phone:       ${latest.phone}`);
    console.log(`Email:       ${latest.email || 'N/A'}`);
    console.log(`Age / Gen:   ${latest.age || '-'} / ${latest.gender || '-'}`);
    console.log(`Goal:        ${latest.fitness_goal}`);
    console.log(`Training:    ${latest.training_mode}`);
    console.log(`Diet:        ${latest.dietary_preference}`);
    console.log(`Days/Week:   ${latest.preferred_days_per_week}`);
    console.log(`Injuries:    ${latest.injuries_or_medical || 'None'}`);
    console.log(`Client Note: "${latest.notes || 'None'}"`);
    console.log(`Submitted:   ${latest.created_at}\n`);
  } catch (err) {
    console.error('Error reading database:', err.message);
  }
}

showDb().then(() => process.exit(0));
