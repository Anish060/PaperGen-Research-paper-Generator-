const axios = require('axios');

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat';

/**
 * Basic generation for both Groq and Ollama
 */
const generateLaTeX = async (prompt, style = 'ieee', source = 'groq') => {
    if (source === 'ollama') {
        return generateWithOllama(prompt, style);
    }
    return generateWithGroq(prompt, style);
};

const generateWithGroq = async (prompt, style) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('Groq API key missing');

    const systemPrompt = getSystemPrompt(style);
    try {
        const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
            model: "llama-3.3-70b-versatile",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Research Topic: ${prompt}. PLEASE PROVIDE AT LEAST 2500 WORDS OF CONTENT.` }
            ],
            temperature: 0.7,
            max_tokens: 8000
        }, {
            headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
        });
        return response.data.choices[0].message.content;
    } catch (error) {
        handleAiError(error);
    }
};

const generateWithOllama = async (prompt, style) => {
    const systemPrompt = getSystemPrompt(style);
    try {
        const response = await axios.post(OLLAMA_URL, {
            model: "llama3.1",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Generate a research paper about: ${prompt}` }
            ],
            stream: false
        });
        return response.data.message.content;
    } catch (error) {
        console.error('Ollama Error:', error.message);
        throw new Error('Ollama connection failed. Is Ollama running on port 11434?');
    }
};

/**
 * HIGH QUALITY MODE: Generates paper piece by piece to ensure length and depth
 */
const generateLongFormPaper = async (prompt, style = 'ieee', source = 'groq') => {
    console.log(`Starting long-form generation for: ${prompt} using ${source}`);
    
    const sections = ["Abstract", "Introduction", "Related Work", "Methodology", "Results & Discussion", "Conclusion"];
    let paperContent = "";

    // Header & Title logic
    const headerPrompt = `Generate the LaTeX preamble, title, and authors for a paper titled: ${prompt}. 
    Use ${style === 'ieee' ? 'IEEEtran (10pt, journal, compsoc)' : 'acmart (sigconf)'}. 
    Include essential packages (amsmath, amssymb, graphicx, cite, booktabs). 
    ONLY return the LaTeX code from \\documentclass to \\maketitle.`;
    const header = await callAi(headerPrompt, source);
    paperContent += header + "\n";

    // 2. Generate Content for each section
    for (const section of sections) {
        console.log(`Generating section: ${section}`);
        const sectionPrompt = `Write an EXTREMELY DETAILED, 1200-word academic section for "${section}" of a paper on "${prompt}". 
        Use professional academic tone. ${section === 'Results & Discussion' ? 'Include a complex LaTeX table or a set of equations.' : 'Use nested subsections if appropriate.'}
        Only return the section content starting with \\section{${section}}.`;
        
        const content = await callAi(sectionPrompt, source);
        paperContent += content + "\n\n";
    }

    // 3. Footer
    paperContent += "\\bibliographystyle{IEEEtran}\n\\end{document}";
    
    return paperContent;
};

/**
 * ENHANCE MODE: Surgical AI tweaks to existing LaTeX
 */
const enhancePaperLaTeX = async (currentLatex, tweakPrompt, source = 'groq') => {
    const prompt = `You are an expert LaTeX assistant. I am writing a research paper.
    
    TASK: Generate a SPECIFIC LaTeX snippet based on this request: "${tweakPrompt}".
    
    CONTEXT (Paper Outline/Structure):
    ${currentLatex.substring(0, 2000)} ... [paper continues]
    
    INSTRUCTIONS:
    1. ONLY return the LaTeX code snippet required to fulfill the request.
    2. Do NOT return the entire document.
    3. Do NOT include any conversational text or explanations.
    4. If the request is for a new section, return only the \\section{...} block.
    5. If the request is for an image or table, return only the figure/table environment.`;

    const content = await callAi(prompt, source);
    return content;
};

const callAi = async (prompt, source) => {
    let content;
    if (source === 'ollama') {
        const res = await axios.post(OLLAMA_URL, {
            model: "llama3.1",
            messages: [{ role: "user", content: prompt }],
            stream: false
        });
        content = res.data.message.content;
    } else {
        const apiKey = process.env.GROQ_API_KEY;
        const res = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 8000
        }, {
            headers: { 'Authorization': `Bearer ${apiKey}` }
        });
        content = res.data.choices[0].message.content;
    }
    return cleanLatex(content);
}

const cleanLatex = (text) => {
    let cleaned = text.replace(/```latex/g, '').replace(/```/g, '');
    const dcIndex = cleaned.indexOf('\\documentclass');
    if (dcIndex !== -1) {
        cleaned = cleaned.substring(dcIndex);
    }
    return cleaned.trim();
}

const getSystemPrompt = (style) => {
    const isIEEE = style === 'ieee';
    return `You are an expert academic researcher and LaTeX typesetter.
Generate a complete, valid LaTeX document in ${isIEEE ? 'IEEE TRANSACTIONS 2-column format' : 'ACM SIGCONF format'}.

CORE REQUIREMENTS:
1. Use ${isIEEE ? '\\documentclass[10pt,journal,compsoc]{IEEEtran}' : '\\documentclass[sigconf]{acmart}'}.
2. Always include: \\usepackage{cite}, \\usepackage{amsmath,amssymb,amsfonts}, \\usepackage{algorithmic}, \\usepackage{graphicx}, \\usepackage{textcomp}, \\usepackage{xcolor}.
3. Content MUST be formal, technical, and dense. No fluff.
4. Ensure the LaTeX is compilation-ready.`;
};

const handleAiError = (error) => {
    const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
    console.error('AI Generation Error Detail:', errorMsg);
    throw new Error(`AI Service Error: ${errorMsg}`);
};

module.exports = { generateLaTeX, generateLongFormPaper, enhancePaperLaTeX };
