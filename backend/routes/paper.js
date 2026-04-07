const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { generateLaTeX, generateLongFormPaper, enhancePaperLaTeX } = require('../services/aiService');
const { compileLaTeX } = require('../services/latexCompiler');
const { query } = require('../db/index');

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const { id } = req.params;
        const uploadDir = path.join(__dirname, '..', 'uploads', id);
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname); // Use original name so LaTeX includes work
    }
});
const upload = multer({ storage });

// Fetch all papers (History)
router.get('/', async (req, res) => {
    try {
        const result = await query('SELECT id, title, prompt, style, long_form, created_at FROM papers ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (error) {
        console.error('History Fetch Error:', error.message);
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

// Fetch a single paper by ID
router.get('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await query('SELECT * FROM papers WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Paper not found' });
        res.json(result.rows[0]);
    } catch (error) {
        console.error('Paper Fetch Error:', error.message);
        res.status(500).json({ error: 'Failed to fetch paper detail' });
    }
});

// List files for a paper
router.get('/:id/files', async (req, res) => {
    const { id } = req.params;
    const uploadDir = path.join(__dirname, '..', 'uploads', id);
    if (!fs.existsSync(uploadDir)) return res.json([]);
    
    try {
        const files = fs.readdirSync(uploadDir);
        res.json(files.map(f => ({ name: f, type: 'image' })));
    } catch (error) {
        res.status(500).json({ error: 'Failed to list files' });
    }
});

// Serve a specific file for preview
router.get('/:id/files/:filename', (req, res) => {
    const { id, filename } = req.params;
    const filePath = path.join(__dirname, '..', 'uploads', id, filename);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('File not found');
    }
});

// Rename a file
router.patch('/:id/files/:oldName', (req, res) => {
    const { id, oldName } = req.params;
    const { newName } = req.body;
    if (!newName) return res.status(400).json({ error: 'New name is required' });

    const dir = path.join(__dirname, '..', 'uploads', id);
    const oldPath = path.join(dir, oldName);
    const newPath = path.join(dir, newName);

    try {
        if (fs.existsSync(oldPath)) {
            fs.renameSync(oldPath, newPath);
            res.json({ success: true, message: 'File renamed' });
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Failed to rename file' });
    }
});

// Delete a file
router.delete('/:id/files/:filename', (req, res) => {
    const { id, filename } = req.params;
    const filePath = path.join(__dirname, '..', 'uploads', id, filename);
    
    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            res.json({ success: true, message: 'File deleted' });
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete file' });
    }
});

// Upload image for a paper
router.post('/:id/upload', upload.single('file'), (req, res) => {
    res.json({ success: true, message: 'File uploaded successfully' });
});

// Update an existing paper (Save manual edits)
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { latex_content } = req.body;
    try {
        await query(
            'UPDATE papers SET latex_content = $1 WHERE id = $2',
            [latex_content, id]
        );
        res.json({ success: true, message: 'Paper updated successfully' });
    } catch (error) {
        console.error('Update Paper Error:', error.message);
        res.status(500).json({ error: 'Failed to update paper' });
    }
});

// Enhance paper LaTeX
router.post('/enhance', async (req, res) => {
    const { latex, prompt, source } = req.body;
    if (!latex || !prompt) return res.status(400).json({ error: 'Latex and Prompt are required' });

    try {
        console.log(`Enhancing paper with prompt: ${prompt}`);
        const enhancedLatex = await enhancePaperLaTeX(latex, prompt, source || 'groq');
        res.json({ success: true, latex: enhancedLatex });
    } catch (error) {
        console.error('Enhance Endpoint Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Generate paper LaTeX and PDF (with Auto-Save)
router.post('/generate', async (req, res) => {
    const { prompt, style, longForm, source } = req.body;

    if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required' });
    }

    try {
        console.log(`Generating ${longForm ? 'Long-Form' : 'Standard'} LaTeX for: ${prompt}`);
        
        let latex;
        if (longForm) {
            latex = await generateLongFormPaper(prompt, style, source || 'groq');
        } else {
            latex = await generateLaTeX(prompt, style, source || 'groq');
        }
        
        // Auto-save to Neon DB
        let paperId = null;
        try {
            const title = prompt.length > 50 ? prompt.substring(0, 47) + '...' : prompt;
            const dbResult = await query(
                'INSERT INTO papers (title, prompt, latex_content, style, long_form) VALUES ($1, $2, $3, $4, $5) RETURNING id',
                [title, prompt, latex, style || 'ieee', !!longForm]
            );
            paperId = dbResult.rows[0].id;
            console.log('Paper saved with ID:', paperId);
        } catch (dbErr) {
            console.error('Database Save Error:', dbErr.message);
        }
        
        res.json({
            success: true,
            id: paperId,
            latex: latex,
            message: 'LaTeX generated and saved successfully'
        });
    } catch (error) {
        console.error('Generation Endpoint Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Compilation endpoint
router.post('/compile', async (req, res) => {
    const { latex, id } = req.body;
    if (!latex) {
        return res.status(400).json({ error: 'LaTeX code is required' });
    }

    try {
        const pdfBuffer = await compileLaTeX(latex, id);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline; filename="paper.pdf"',
            'Content-Length': pdfBuffer.length
        });
        res.send(Buffer.from(pdfBuffer));
    } catch (error) {
        console.error('Compilation Endpoint Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
