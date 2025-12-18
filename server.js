const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// CONFIGURATION
const PORT = process.env.PORT || 3000;
const algorithm = 'aes-256-cbc';

// Use environment variables for security. 
// On Render, you will set these in the dashboard.
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY ? Buffer.from(process.env.ENCRYPTION_KEY, 'hex') : crypto.randomBytes(32);
const IV = process.env.IV ? Buffer.from(process.env.IV, 'hex') : crypto.randomBytes(16);
const CLIENT_API_KEY = process.env.CLIENT_API_KEY || "dev_key_123";

// DATABASE PATH (Render uses a temporary filesystem unless using a Disk)
const DB_FILE = path.join(__dirname, 'database.json');

// TOKENIZATION FUNCTION
function tokenize(text) {
    if (!text) return null;
    let cipher = crypto.createCipheriv(algorithm, ENCRYPTION_KEY, IV);
    let encrypted = cipher.update(text.toString());
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return encrypted.toString('hex');
}

// 1. ENDPOINT: FOR USER SUBMISSION (Screen 1 & 2)
app.post('/store-data', (req, res) => {
    const rawData = req.body;
    const tokenizedData = {
        firstName: rawData.firstName,
        lastName: rawData.lastName,
        mobile: tokenize(rawData.mobile),
        aadhar: tokenize(rawData.aadhar),
        pan: tokenize(rawData.pan),
        email: tokenize(rawData.email),
        address: tokenize(rawData.address),
        employment: {
            company: rawData.company,
            designation: rawData.designation,
            income: tokenize(rawData.income)
        },
        timestamp: new Date().toISOString()
    };

    let database = [];
    if (fs.existsSync(DB_FILE)) {
        database = JSON.parse(fs.readFileSync(DB_FILE));
    }
    database.push(tokenizedData);
    fs.writeFileSync(DB_FILE, JSON.stringify(database, null, 2));
    res.status(200).json({ message: "Data stored securely!" });
});

// 2. ENDPOINT: FOR CLIENT ACCESS (Live Client Request)
app.get('/api/v1/client/fetch-users', (req, res) => {
    const providedKey = req.headers['x-api-key'];

    if (!providedKey || providedKey !== CLIENT_API_KEY) {
        return res.status(401).json({ error: "Access Denied: Invalid API Key" });
    }

    if (fs.existsSync(DB_FILE)) {
        const data = JSON.parse(fs.readFileSync(DB_FILE));
        res.json({ status: "Success", count: data.length, data: data });
    } else {
        res.json({ status: "Success", data: [] });
    }
});

app.listen(PORT, () => console.log(`Server live on port ${PORT}`));