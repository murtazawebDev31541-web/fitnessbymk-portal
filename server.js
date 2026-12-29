const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const COACH_PIN = process.env.COACH_PIN || '';
const TOKEN_SECRET = process.env.AUTH_SECRET || crypto.createHash('sha256').update(`mk_crm_secret_v1::${COACH_PIN}`).digest('hex');
const revokedCoachTokens = new Set();

function verifyPinMatch(inputPin) {
    if (!COACH_PIN || !inputPin) return false;
    const expectedHash = crypto.createHash('sha256').update(String(COACH_PIN).trim()).digest();
    const actualHash = crypto.createHash('sha256').update(String(inputPin).trim()).digest();
    return crypto.timingSafeEqual(expectedHash, actualHash);
}

function signCoachToken() {
    const payload = Buffer.from(JSON.stringify({
        role: 'coach',
        iat: Date.now(),
        exp: Date.now() + 24 * 60 * 60 * 1000
    })).toString('base64url');
    const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    return `${payload}.${signature}`;
}

function verifyCoachToken(token) {
    if (!token || revokedCoachTokens.has(token)) return false;
    const parts = String(token).split('.');
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return false;
    }
    try {
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return parsed.role === 'coach' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
    } catch {
        return false;
    }
}

// Confidential Coach Authentication Middleware
function requireCoachAuth(req, res, next) {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim() || req.query.token;
    if (!verifyCoachToken(token)) {
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Confidential Coach PIN required.'
        });
    }
    next();
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend assets
app.use(express.static(path.join(__dirname, 'public')));

// Initialize DB immediately when running standalone locally
if (!process.env.VERCEL && require.main === module) {
    db.initDb().catch(err => {
        console.error('Initial DB init error:', err.message);
    });
}

// --- API ROUTES ---

// 1. Submit Client Intake / Assessment
app.post('/api/intake', async (req, res) => {
    try {
        const {
            full_name, phone, email, age, gender, fitness_goal,
            current_weight, target_weight, height, activity_level,
            training_mode, experience_level, dietary_preference,
            injuries_or_medical, preferred_days_per_week, notes
        } = req.body;

        if (!full_name || !phone || !fitness_goal) {
            return res.status(400).json({
                success: false,
                error: 'Full Name, Phone/WhatsApp number, and Fitness Goal are required.'
            });
        }

        const result = await db.createClientIntake({
            full_name, phone, email, age, gender, fitness_goal,
            current_weight, target_weight, height, activity_level,
            training_mode, experience_level, dietary_preference,
            injuries_or_medical, preferred_days_per_week, notes
        });

        res.status(201).json(result);
    } catch (err) {
        console.error('Error handling intake submission:', err);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// 2. Get All Clients (with search and status filter - Confidential)
app.get('/api/clients', requireCoachAuth, async (req, res) => {
    try {
        const { search, status } = req.query;
        const result = await db.getAllClients(search, status);
        res.json(result);
    } catch (err) {
        console.error('Error getting clients:', err);
        res.status(500).json({ success: false, error: 'Could not fetch clients' });
    }
});

// 3. Update Client Status (Confidential)
app.patch('/api/clients/:id/status', requireCoachAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        if (!status) {
            return res.status(400).json({ success: false, error: 'Status is required' });
        }
        const result = await db.updateClientStatus(id, status);
        res.json(result);
    } catch (err) {
        console.error('Error updating client status:', err);
        res.status(500).json({ success: false, error: 'Could not update status' });
    }
});

// 4. Get Dashboard Stats (Confidential)
app.get('/api/stats', requireCoachAuth, async (req, res) => {
    try {
        const stats = await db.getStats();
        res.json(stats);
    } catch (err) {
        console.error('Error getting stats:', err);
        res.status(500).json({ success: false, error: 'Could not fetch stats' });
    }
});

// 5. Database Health & Retry Reconnection
app.get('/api/health', async (req, res) => {
    await db.ensureDbInitialized();
    res.json(db.checkHealth());
});

app.post('/api/db/retry', requireCoachAuth, async (req, res) => {
    try {
        await db.initDb();
        res.json(db.checkHealth());
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/db/tables', requireCoachAuth, async (req, res) => {
    try {
        const result = await db.getDatabaseTables();
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// 6. Verify Coach PIN & Generate Confidential Session Token
app.post('/api/auth/verify-pin', (req, res) => {
    const { pin } = req.body;
    if (verifyPinMatch(pin)) {
        const token = signCoachToken();
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, error: 'Incorrect Confidential PIN' });
    }
});

// 7. Revoke Confidential Session Token (Lock CRM)
app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token) {
        revokedCoachTokens.add(token);
    }
    res.json({ success: true, message: 'Confidential session locked successfully' });
});

// 8. Export Client Roster to CSV (Confidential)
app.get('/api/export/csv', requireCoachAuth, async (req, res) => {
    try {
        const { clients } = await db.getAllClients();
        const headers = [
            'ID', 'Full Name', 'Phone', 'Email', 'Age', 'Gender', 'Goal',
            'Current Weight (kg)', 'Target Weight (kg)', 'Training Mode',
            'Experience', 'Diet', 'Status', 'Date Submitted'
        ];
        const rows = clients.map(c => [
            c.id,
            `"${(c.full_name || '').replace(/"/g, '""')}"`,
            `"${(c.phone || '').replace(/"/g, '""')}"`,
            `"${(c.email || '').replace(/"/g, '""')}"`,
            c.age || '',
            c.gender || '',
            `"${(c.fitness_goal || '').replace(/"/g, '""')}"`,
            c.current_weight || '',
            c.target_weight || '',
            `"${(c.training_mode || '').replace(/"/g, '""')}"`,
            `"${(c.experience_level || '').replace(/"/g, '""')}"`,
            `"${(c.dietary_preference || '').replace(/"/g, '""')}"`,
            `"${(c.status || '').replace(/"/g, '""')}"`,
            `"${c.created_at || ''}"`
        ]);

        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="fitnessbymk_clients.csv"');
        res.send(csvContent);
    } catch (err) {
        console.error('Error generating CSV export:', err);
        res.status(500).send('Error generating export');
    }
});

// Coach CRM route alias
app.get('/coach', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'coach.html'));
});

// Fallback to index
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server locally (Vercel uses serverless export via api/index.js)
if (!process.env.VERCEL && require.main === module) {
    app.listen(PORT, () => {
        console.log(`=======================================================`);
        console.log(`🏋️  fit_nessbymk Portal running at: http://localhost:${PORT}`);
        console.log(`📱  Coach Murtaza CRM Dashboard: http://localhost:${PORT}/coach.html`);
        console.log(`🗄️   Database: PostgreSQL with automatic resilient fallback`);
        console.log(`=======================================================`);
    });
}

module.exports = app;
