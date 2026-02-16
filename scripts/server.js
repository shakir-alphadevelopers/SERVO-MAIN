
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || process.env.GEMINI_API_KEY;

// Fix for __dirname in module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increased limit for CSV data

// Serve static files from 'dist' (Vite build)
app.use(express.static(path.join(__dirname, 'dist')));

// Health Check / Auth Status
app.get('/api/health', (req, res) => {
  if (API_KEY) {
    res.json({ status: 'ok', mode: 'enterprise' });
  } else {
    res.status(503).json({ status: 'error', message: 'No API Key configured on server' });
  }
});

// Proxy Endpoint for Gemini
app.post('/api/generate', async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({ error: 'Server misconfiguration: API Key missing' });
  }

  try {
    const { model, contents, config } = req.body;
    
    // Initialize SDK on server-side with the hidden key
    const ai = new GoogleGenAI({ apiKey: API_KEY });
    
    // Call the model
    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
      config: config
    });

    // Send back the full response text and metadata
    // We construct a simplified response object for the frontend
    res.json({
      text: response.text,
      candidates: response.candidates,
      usageMetadata: response.usageMetadata
    });

  } catch (error) {
    console.error('Gemini API Error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to generate content',
      details: error.toString() 
    });
  }
});

// Catch-all handler for SPA (React Router)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AdPilot Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`API Key Present: ${!!API_KEY}`);
});
