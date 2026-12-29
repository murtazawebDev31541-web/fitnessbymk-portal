const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const bundledFallbackFile = path.join(__dirname, '..', 'data', 'clients_cache.json');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const dataDir = isServerless ? '/tmp' : path.join(__dirname, '..', 'data');
const fallbackFile = isServerless
    ? path.join('/tmp', 'fitnessbymk_clients_cache.json')
    : bundledFallbackFile;

let memoryCache = null;

function ensureFallbackStore() {
    try {
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        if (!fs.existsSync(fallbackFile)) {
            if (isServerless && fs.existsSync(bundledFallbackFile)) {
                fs.copyFileSync(bundledFallbackFile, fallbackFile);
            } else {
                fs.writeFileSync(fallbackFile, JSON.stringify([], null, 2));
            }
        }
    } catch (err) {
        console.warn('Fallback file init warning:', err.message);
    }
}

function readFallbackItems() {
    ensureFallbackStore();
    try {
        if (fs.existsSync(fallbackFile)) {
            const raw = fs.readFileSync(fallbackFile, 'utf8');
            const parsed = JSON.parse(raw);
            memoryCache = parsed;
            return parsed;
        }
    } catch (err) {
        console.warn('Fallback read warning:', err.message);
    }
    if (memoryCache) return memoryCache;
    try {
        if (fs.existsSync(bundledFallbackFile)) {
            memoryCache = JSON.parse(fs.readFileSync(bundledFallbackFile, 'utf8'));
            return memoryCache;
        }
    } catch (e) {
        // ignore
    }
    memoryCache = [];
    return memoryCache;
}

function writeFallbackItems(items) {
    memoryCache = items;
    ensureFallbackStore();
    try {
        fs.writeFileSync(fallbackFile, JSON.stringify(items, null, 2));
    } catch (err) {
        console.warn('Fallback write warning:', err.message);
    }
}

ensureFallbackStore();

const connectionUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const hasExplicitPgEnv = Boolean(connectionUrl || process.env.PGHOST);
const skipPgOnServerless = isServerless && !hasExplicitPgEnv;

// PostgreSQL Connection configuration
const poolConfig = connectionUrl
    ? {
        connectionString: connectionUrl,
        ssl: connectionUrl.includes('localhost') || connectionUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false },
        connectionTimeoutMillis: 4000,
    }
    : {
        host: process.env.PGHOST || '127.0.0.1',
        port: parseInt(process.env.PGPORT || '5432', 10),
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD || 'postgres',
        database: process.env.PGDATABASE || 'fitnessbymk',
        connectionTimeoutMillis: 3000,
    };

const pool = skipPgOnServerless ? null : new Pool(poolConfig);

if (pool) {
    pool.on('error', (err) => {
        isPgConnected = false;
        lastPgError = err.message;
        console.warn('PostgreSQL pool idle error:', err.message);
    });
}

let isPgConnected = false;
let lastPgError = skipPgOnServerless ? 'No cloud DATABASE_URL configured; using serverless cache.' : null;
let initPromise = null;

function toNullableInt(val) {
    if (val === undefined || val === null || val === '') return null;
    const n = parseInt(val, 10);
    return Number.isFinite(n) ? n : null;
}

function toNullableFloat(val) {
    if (val === undefined || val === null || val === '') return null;
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : null;
}

async function connectPg() {
    if (!pool) {
        throw new Error('No cloud PostgreSQL connection configured');
    }
    return await pool.connect();
}

// Initialize PostgreSQL Schema
async function initDb() {
    if (skipPgOnServerless) {
        isPgConnected = false;
        lastPgError = 'No cloud DATABASE_URL configured; using serverless cache.';
        return;
    }
    let client;
    try {
        client = await connectPg();
        isPgConnected = true;
        lastPgError = null;
        console.log('✅ Connected successfully to PostgreSQL database!');

        // Run schema
        const schemaPath = path.join(__dirname, 'schema.sql');
        if (fs.existsSync(schemaPath)) {
            const sql = fs.readFileSync(schemaPath, 'utf8');
            await client.query(sql);
            console.log('✅ PostgreSQL Schema initialized (tables ready).');
        }

        // Run seed if core or new tables are empty (idempotent DO block per table)
        const countRes = await client.query(`
            SELECT
                (SELECT COUNT(*) FROM client_intakes)::int AS intakes_count,
                (SELECT COUNT(*) FROM payment_records)::int AS payments_count
        `);
        if (countRes.rows[0].intakes_count === 0 || countRes.rows[0].payments_count === 0) {
            const seedPath = path.join(__dirname, 'seed.sql');
            if (fs.existsSync(seedPath)) {
                const seedSql = fs.readFileSync(seedPath, 'utf8');
                await client.query(seedSql);
                console.log('✅ Seed data inserted into PostgreSQL.');
            }
        }

        // Sync any cached leads from offline mode
        await syncFallbackToPg(client);
    } catch (err) {
        isPgConnected = false;
        lastPgError = err.message;
        initPromise = null;
        console.warn('⚠️  PostgreSQL connection unavailable (' + err.message + ').');
        console.warn('⚡ Operating with resilient local data store. Submissions will be safely captured and synced once PostgreSQL is running.');
    } finally {
        if (client) client.release();
    }
}

async function ensureDbInitialized() {
    if (!initPromise) {
        initPromise = initDb();
    }
    await initPromise;
}

// Sync cached local files into PostgreSQL when DB comes online
async function syncFallbackToPg(client) {
    try {
        const items = readFallbackItems();
        const unsynced = items.filter(i => !i.synced_to_pg);
        if (unsynced.length > 0) {
            console.log(`🔄 Syncing ${unsynced.length} cached client inquiries to PostgreSQL...`);
            for (const item of unsynced) {
                await client.query(
                    `INSERT INTO client_intakes (
                        full_name, email, phone, age, gender, fitness_goal, current_weight, 
                        target_weight, height, activity_level, training_mode, experience_level, 
                        dietary_preference, injuries_or_medical, preferred_days_per_week, notes, status, created_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
                    [
                        item.full_name, item.email, item.phone, item.age, item.gender,
                        item.fitness_goal, item.current_weight, item.target_weight, item.height,
                        item.activity_level, item.training_mode, item.experience_level,
                        item.dietary_preference, item.injuries_or_medical, item.preferred_days_per_week || 4,
                        item.notes, item.status || 'New Lead', item.created_at || new Date()
                    ]
                );
                item.synced_to_pg = true;
            }
            writeFallbackItems(items);
            console.log('✅ Local cache synced to PostgreSQL.');
        }
    } catch (e) {
        console.error('Error during fallback sync:', e.message);
    }
}

// Helper to query PostgreSQL or fallback
async function query(text, params = []) {
    if (isPgConnected && pool) {
        try {
            return await pool.query(text, params);
        } catch (err) {
            isPgConnected = false;
            lastPgError = err.message;
            console.error('PostgreSQL query error, falling back:', err.message);
        }
    }
    return null;
}

// Client Operations
async function createClientIntake(data) {
    await ensureDbInitialized();
    const now = new Date();
    // Try PostgreSQL first
    try {
        const client = await connectPg();
        isPgConnected = true;
        lastPgError = null;
        const res = await client.query(
            `INSERT INTO client_intakes (
                full_name, email, phone, age, gender, fitness_goal, current_weight, 
                target_weight, height, activity_level, training_mode, experience_level, 
                dietary_preference, injuries_or_medical, preferred_days_per_week, notes, status, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
            RETURNING *`,
            [
                data.full_name, data.email || null, data.phone, toNullableInt(data.age),
                data.gender || null, data.fitness_goal,
                toNullableFloat(data.current_weight),
                toNullableFloat(data.target_weight),
                data.height || null, data.activity_level || null,
                data.training_mode || 'Online Coaching', data.experience_level || 'Beginner',
                data.dietary_preference || 'Standard', data.injuries_or_medical || null,
                toNullableInt(data.preferred_days_per_week) || 4,
                data.notes || null, 'New Lead', now
            ]
        );
        client.release();
        return { success: true, client: res.rows[0], storage: 'postgresql' };
    } catch (err) {
        isPgConnected = false;
        lastPgError = err.message;
        console.warn('Saving to local cache due to PG state:', err.message);

        // Fallback persistence
        const items = readFallbackItems();
        const newClient = {
            id: items.length + 1,
            full_name: data.full_name,
            email: data.email || '',
            phone: data.phone,
            age: toNullableInt(data.age),
            gender: data.gender || '',
            fitness_goal: data.fitness_goal,
            current_weight: toNullableFloat(data.current_weight),
            target_weight: toNullableFloat(data.target_weight),
            height: data.height || '',
            activity_level: data.activity_level || '',
            training_mode: data.training_mode || 'Online Coaching',
            experience_level: data.experience_level || 'Beginner',
            dietary_preference: data.dietary_preference || 'Standard',
            injuries_or_medical: data.injuries_or_medical || '',
            preferred_days_per_week: toNullableInt(data.preferred_days_per_week) || 4,
            notes: data.notes || '',
            status: 'New Lead',
            created_at: now.toISOString(),
            synced_to_pg: false
        };
        items.unshift(newClient);
        writeFallbackItems(items);
        return { success: true, client: newClient, storage: 'local_cache', pg_error: err.message };
    }
}

async function getAllClients(search = '', status = '') {
    await ensureDbInitialized();
    try {
        const client = await connectPg();
        isPgConnected = true;
        lastPgError = null;

        let queryStr = 'SELECT * FROM client_intakes WHERE 1=1';
        const params = [];
        let pIndex = 1;

        if (status && status !== 'all') {
            queryStr += ` AND status = $${pIndex++}`;
            params.push(status);
        }
        if (search) {
            queryStr += ` AND (full_name ILIKE $${pIndex} OR phone ILIKE $${pIndex} OR email ILIKE $${pIndex} OR fitness_goal ILIKE $${pIndex})`;
            params.push(`%${search}%`);
            pIndex++;
        }
        queryStr += ' ORDER BY created_at DESC';

        const res = await client.query(queryStr, params);
        client.release();
        return { clients: res.rows, storage: 'postgresql' };
    } catch (err) {
        isPgConnected = false;
        lastPgError = err.message;

        // Fallback store
        let items = readFallbackItems();
        if (items.length === 0) {
            // Provide sample leads if local store is clean
            items = [
                {
                    id: 1,
                    full_name: 'Hamza Tariq',
                    email: 'hamza.tariq@gmail.com',
                    phone: '+92 300 1234567',
                    age: 24,
                    gender: 'Male',
                    fitness_goal: 'Lean Muscle Mass & Aesthetics',
                    current_weight: 68.0,
                    target_weight: 75.0,
                    height: '5 ft 10 in',
                    activity_level: 'Moderate (3x/week)',
                    training_mode: 'Online Coaching',
                    experience_level: 'Intermediate',
                    dietary_preference: 'High Protein Halal',
                    injuries_or_medical: 'Slight lower back stiffness from desk job',
                    preferred_days_per_week: 5,
                    notes: 'Need strict diet plan with budget friendly meal prep options.',
                    status: 'New Lead',
                    created_at: new Date(Date.now() - 3600000 * 4).toISOString()
                },
                {
                    id: 2,
                    full_name: 'Ayesha Malik',
                    email: 'ayesha.m@yahoo.com',
                    phone: '+92 321 9876543',
                    age: 28,
                    gender: 'Female',
                    fitness_goal: 'Fat Loss & Core Toning',
                    current_weight: 76.5,
                    target_weight: 62.0,
                    height: '5 ft 4 in',
                    activity_level: 'Sedentary',
                    training_mode: 'Physical Gym Training',
                    experience_level: 'Beginner',
                    dietary_preference: 'High Protein + Low Carb',
                    injuries_or_medical: 'None',
                    preferred_days_per_week: 4,
                    notes: 'Looking for personal attention and motivation to stay consistent.',
                    status: 'Under Review',
                    created_at: new Date(Date.now() - 3600000 * 24).toISOString()
                },
                {
                    id: 3,
                    full_name: 'Zubair Ahmed',
                    email: 'zubair.ahmed99@outlook.com',
                    phone: '+92 333 4455667',
                    age: 31,
                    gender: 'Male',
                    fitness_goal: 'Body Recomposition & Strength',
                    current_weight: 84.0,
                    target_weight: 78.0,
                    height: '6 ft 0 in',
                    activity_level: 'Active (4x/week)',
                    training_mode: 'Hybrid',
                    experience_level: 'Intermediate',
                    dietary_preference: 'Standard Balanced',
                    injuries_or_medical: 'Past rotator cuff strain (fully healed)',
                    preferred_days_per_week: 5,
                    notes: 'Want to break plateaus in bench press and squat while leaning down.',
                    status: 'Active Client',
                    created_at: new Date(Date.now() - 3600000 * 72).toISOString()
                }
            ];
            writeFallbackItems(items);
        }

        let filtered = items;
        if (status && status !== 'all') {
            filtered = filtered.filter(i => i.status.toLowerCase() === status.toLowerCase());
        }
        if (search) {
            const s = search.toLowerCase();
            filtered = filtered.filter(i =>
                (i.full_name && i.full_name.toLowerCase().includes(s)) ||
                (i.phone && i.phone.toLowerCase().includes(s)) ||
                (i.email && i.email.toLowerCase().includes(s)) ||
                (i.fitness_goal && i.fitness_goal.toLowerCase().includes(s))
            );
        }
        return { clients: filtered, storage: 'local_cache', pg_error: err.message };
    }
}

async function updateClientStatus(id, newStatus) {
    await ensureDbInitialized();
    try {
        const client = await connectPg();
        isPgConnected = true;
        lastPgError = null;
        const res = await client.query(
            'UPDATE client_intakes SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
            [newStatus, id]
        );
        client.release();
        return { success: true, client: res.rows[0], storage: 'postgresql' };
    } catch (err) {
        isPgConnected = false;
        lastPgError = err.message;
        const items = readFallbackItems();
        const target = items.find(i => String(i.id) === String(id));
        if (target) {
            target.status = newStatus;
            target.updated_at = new Date().toISOString();
            writeFallbackItems(items);
            return { success: true, client: target, storage: 'local_cache' };
        }
        return { success: false, error: 'Client not found' };
    }
}

async function getStats() {
    const clientsData = await getAllClients();
    const clients = clientsData.clients || [];
    return {
        totalLeads: clients.length,
        newLeads: clients.filter(c => c.status === 'New Lead').length,
        underReview: clients.filter(c => c.status === 'Under Review').length,
        activeClients: clients.filter(c => c.status === 'Active Client').length,
        storage: clientsData.storage,
        pg_connected: isPgConnected,
        pg_error: lastPgError
    };
}

function checkHealth() {
    return {
        pg_connected: isPgConnected,
        pg_config: {
            host: poolConfig.host || 'connectionString',
            port: poolConfig.port || 5432,
            database: poolConfig.database || 'fitnessbymk',
            user: poolConfig.user || 'postgres'
        },
        last_error: lastPgError
    };
}

async function getDatabaseTables() {
    await ensureDbInitialized();
    const client = await connectPg();
    try {
        const res = await client.query(
            `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
        );
        const tables = [];
        for (const row of res.rows) {
            const countRes = await client.query(`SELECT COUNT(*)::int AS row_count FROM "${row.table_name}"`);
            tables.push({ table: row.table_name, rows: countRes.rows[0].row_count });
        }
        return { success: true, totalTables: tables.length, tables };
    } finally {
        client.release();
    }
}

module.exports = {
    pool,
    initDb,
    ensureDbInitialized,
    createClientIntake,
    getAllClients,
    updateClientStatus,
    getStats,
    checkHealth,
    getDatabaseTables
};
