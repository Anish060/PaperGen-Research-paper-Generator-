const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * Compiles LaTeX string to PDF using local MiKTeX pdflatex
 * Returns the PDF buffer.
 * Supports image assets if paperId is provided.
 */
const compileLaTeX = async (latexCode, paperId = null) => {
    return new Promise((resolve, reject) => {
        const compileId = crypto.randomBytes(8).toString('hex');
        const rootTmpDir = path.join(__dirname, '..', 'tmp');
        const workingDir = path.join(rootTmpDir, compileId);
        
        // Ensure directories exist
        if (!fs.existsSync(rootTmpDir)) fs.mkdirSync(rootTmpDir);
        if (!fs.existsSync(workingDir)) fs.mkdirSync(workingDir);

        const texFile = path.join(workingDir, `main.tex`);
        const pdfFile = path.join(workingDir, `main.pdf`);

        // 1. If paperId provided, copy uploaded assets to working directory
        if (paperId) {
            const uploadDir = path.join(__dirname, '..', 'uploads', paperId.toString());
            if (fs.existsSync(uploadDir)) {
                const assets = fs.readdirSync(uploadDir);
                assets.forEach(asset => {
                    fs.copyFileSync(
                        path.join(uploadDir, asset),
                        path.join(workingDir, asset)
                    );
                });
            }
        }

        // 2. Write LaTeX content to temporary .tex file
        fs.writeFileSync(texFile, latexCode);

        // 3. Execute pdflatex
        // We run it inside the working directory so it finds local images automatically
        const command = `pdflatex -interaction=nonstopmode "main.tex"`;
        
        console.log(`Executing in ${workingDir}: ${command}`);

        exec(command, { cwd: workingDir }, (error, stdout, stderr) => {
            if (fs.existsSync(pdfFile)) {
                const pdfBuffer = fs.readFileSync(pdfFile);
                
                // Cleanup in background
                setTimeout(() => {
                   try {
                     fs.rmSync(workingDir, { recursive: true, force: true });
                   } catch (e) {
                     console.error('Cleanup Error:', e.message);
                   }
                }, 5000);

                resolve(pdfBuffer);
            } else {
                console.error('LaTeX Execution Logs:', stdout);
                reject(new Error('Failed to generate PDF. Check LaTeX syntax or missing packages. logs: ' + stdout.substring(0, 500)));
            }
        });
    });
};

module.exports = { compileLaTeX };
