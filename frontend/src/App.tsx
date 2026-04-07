import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  generatePaper, compileToPdf, fetchHistory, getPaperById, 
  updatePaper, PaperHistoryItem, enhancePaper, uploadFile, 
  fetchFiles, PaperFile, getFileUrl, renameFile, deleteFile 
} from './services/api';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from 'react-simple-code-editor';
// @ts-ignore
import { highlight, languages } from 'prismjs/components/prism-core';
import 'prismjs/components/prism-latex';
import 'prismjs/themes/prism.css';

import { 
  FileText, Send, Download, PenTool, Layout, History, 
  Loader2, Sparkles, AlertCircle, Settings, ChevronRight,
  BookOpen, Layers, Monitor, Share2, BrainCircuit, Cpu,
  Search, Calendar, X, Trash2, Code, RefreshCw, Save,
  CheckCircle2, Info, FolderTree, Upload, Wand2, Image as ImageIcon, Plus, 
  Edit3, Eye, MoreVertical, List, ChevronDown, Copy, Check
} from 'lucide-react';

interface OutlineItem {
  id: string;
  type: 'section' | 'subsection';
  title: string;
  line: number;
}

const App: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('ieee');
  const [source, setSource] = useState('groq');
  const [longForm, setLongForm] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isFileTreeOpen, setIsFileTreeOpen] = useState(true);
  const [explorerTab, setExplorerTab] = useState<'files' | 'outline'>('files');
  const [activeTab, setActiveTab] = useState<'preview' | 'editor'>('preview');
  const [history, setHistory] = useState<PaperHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [currentPaperId, setCurrentPaperId] = useState<number | null>(null);
  const [latex, setLatex] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tweakPrompt, setTweakPrompt] = useState('');
  const [files, setFiles] = useState<PaperFile[]>([]);
  const [previewFile, setPreviewFile] = useState<string | null>(null);
  const [editingFile, setEditingFile] = useState<{old: string, new: string} | null>(null);
  
  // Snippet Modal State
  const [snippetResult, setSnippetResult] = useState<string | null>(null);
  const [isSnippetModalOpen, setIsSnippetModalOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    if (currentPaperId && activeTab === 'editor') {
      loadFiles();
    }
  }, [currentPaperId, activeTab]);

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const data = await fetchHistory();
      setHistory(data);
    } catch (err) {
      console.error('Failed to load history');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadFiles = async () => {
    if (!currentPaperId) return;
    try {
      const data = await fetchFiles(currentPaperId);
      setFiles(data);
    } catch (err) {
      console.error('Failed to load files');
    }
  };

  const handleGenerate = async () => {
    if (!prompt) return;
    setIsGenerating(true);
    setError(null);
    setPdfUrl(null);
    setCurrentPaperId(null);

    try {
      const { latex: generatedLatex, id } = await generatePaper(prompt, style, longForm, source);
      setLatex(generatedLatex);
      setCurrentPaperId(id);
      
      const pdfBlob = await compileToPdf(generatedLatex, id);
      const url = URL.createObjectURL(pdfBlob);
      setPdfUrl(url);
      loadHistory();
      setActiveTab('preview');
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEnhance = async () => {
    if (!latex || !tweakPrompt) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const snippet = await enhancePaper(latex, tweakPrompt, source);
      setSnippetResult(snippet);
      setIsSnippetModalOpen(true);
      setTweakPrompt('');
    } catch (err: any) {
      setError(err.message || 'Snippet generation failed.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleNewPaper = () => {
    setPrompt('');
    setLatex('');
    setCurrentPaperId(null);
    setPdfUrl(null);
    setError(null);
    setTweakPrompt('');
    setFiles([]);
    setIsHistoryOpen(false);
    setActiveTab('preview');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!currentPaperId || !e.target.files?.[0]) return;
    try {
      await uploadFile(currentPaperId, e.target.files[0]);
      loadFiles();
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setError('File upload failed');
    }
  };

  const handleRename = async () => {
    if (!currentPaperId || !editingFile || !editingFile.new) return;
    try {
      await renameFile(currentPaperId, editingFile.old, editingFile.new);
      setEditingFile(null);
      loadFiles();
    } catch (err: any) {
      setError('Rename failed');
    }
  };

  const handleDelete = async (filename: string) => {
    if (!currentPaperId || !window.confirm(`Are you sure you want to delete ${filename}?`)) return;
    try {
      await deleteFile(currentPaperId, filename);
      loadFiles();
    } catch (err: any) {
      setError('Deletion failed');
    }
  };

  const handleRecompile = async () => {
    if (!latex) return;
    setIsGenerating(true);
    setError(null);
    try {
      if (currentPaperId) {
        await updatePaper(currentPaperId, latex);
      }
      const pdfBlob = await compileToPdf(latex, currentPaperId);
      const url = URL.createObjectURL(pdfBlob);
      setPdfUrl(url);
      setActiveTab('preview');
      if (currentPaperId) loadHistory();
    } catch (err: any) {
      setError(err.message || 'Compilation failed. Check your LaTeX syntax.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLoadFromHistory = async (id: number) => {
    setIsGenerating(true);
    setError(null);
    setCurrentPaperId(id);
    try {
      const detail = await getPaperById(id);
      setPrompt(detail.prompt);
      setStyle(detail.style);
      setLongForm(detail.long_form);
      setLatex(detail.latex_content);
      
      const pdfBlob = await compileToPdf(detail.latex_content, id);
      const url = URL.createObjectURL(pdfBlob);
      setPdfUrl(url);
      setIsHistoryOpen(false);
      setActiveTab('preview');
    } catch (err: any) {
      setError('Failed to reload paper from history');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyToClipboard = () => {
    if (!snippetResult) return;
    navigator.clipboard.writeText(snippetResult);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const outline: OutlineItem[] = useMemo(() => {
    if (!latex) return [];
    const lines = latex.split('\n');
    const items: OutlineItem[] = [];
    lines.forEach((line, index) => {
      const sectionMatch = line.match(/\\section\{([^}]+)\}/);
      const subsectionMatch = line.match(/\\subsection\{([^}]+)\}/);
      if (sectionMatch) {
         items.push({ id: `s-${index}`, type: 'section', title: sectionMatch[1], line: index });
      } else if (subsectionMatch) {
         items.push({ id: `ss-${index}`, type: 'subsection', title: subsectionMatch[1], line: index });
      }
    });
    return items;
  }, [latex]);

  const scrollToLine = (line: number) => {
    if (!editorRef.current) return;
    const textarea = editorRef.current.querySelector('textarea');
    if (!textarea) return;
    
    const lineHeight = 24; // Strict line-height from CSS
    const padding = 32;    // Padding from Editor component
    const scrollTarget = (line * lineHeight) + padding - 40; // Subtract small offset to center better
    
    editorRef.current.scrollTo({
      top: scrollTarget,
      behavior: 'smooth'
    });
    
    // Also focus and move cursor
    textarea.focus();
    const text = textarea.value;
    const lines = text.split('\n');
    let pos = 0;
    for (let i = 0; i < line; i++) {
        pos += lines[i].length + 1;
    }
    textarea.setSelectionRange(pos, pos);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="flex h-screen overflow-hidden text-slate-800 bg-brand-bg relative selection:bg-brand-primary/10 selection:text-brand-primary">
      <div className="mesh-bg opacity-30 pointer-events-none" />

      {/* Sidebar Navigation */}
      <aside className="w-20 lg:w-64 border-r border-slate-200 bg-white/40 backdrop-blur-xl flex flex-col items-center py-6 gap-8 z-40 transition-all duration-300 shadow-[20px_0_40px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-3 px-6 lg:scale-110">
          <div className="p-2 bg-gradient-to-tr from-brand-primary to-indigo-400 rounded-xl shadow-lg shadow-brand-primary/20">
            <Sparkles className="text-white" size={20} />
          </div>
          <span className="hidden lg:block font-outfit font-black text-xl tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-brand-primary to-indigo-600">PaperGen</span>
        </div>

        <nav className="flex-1 flex flex-col gap-4 w-full px-5">
          <button 
            onClick={() => setIsHistoryOpen(false)}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-300 ${!isHistoryOpen ? 'bg-white shadow-[0_4px_16px_rgba(99,102,241,0.08)] text-brand-primary font-bold border border-brand-primary/10' : 'text-slate-400 hover:bg-white hover:text-slate-600'}`}
          >
            <PenTool size={18} />
            <span className="hidden lg:block text-sm">Generator</span>
          </button>
          <button 
            onClick={() => { setIsHistoryOpen(true); loadHistory(); }}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-300 ${isHistoryOpen ? 'bg-white shadow-[0_4px_16px_rgba(99,102,241,0.08)] text-brand-primary font-bold border border-brand-primary/10' : 'text-slate-400 hover:bg-white hover:text-slate-600'}`}
          >
            <History size={18} />
            <span className="hidden lg:block text-sm">History</span>
          </button>
        </nav>

        <div className="mt-auto px-5 w-full space-y-3 pb-4">
          <button className="flex items-center gap-3 p-3 rounded-xl text-slate-400 hover:bg-white hover:text-slate-600 w-full transition-all">
            <Settings size={18} />
            <span className="hidden lg:block text-sm">Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10">
        <header className="h-16 border-b border-slate-200 flex items-center justify-between px-8 bg-white/40 backdrop-blur-md shrink-0 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-bold uppercase tracking-widest">
            <span>WORKSPACE</span>
            <ChevronRight size={14} />
            <span className="text-slate-800 tracking-tight">RESEARCH SYNTESIZER</span>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={handleNewPaper} className="btn-ghost text-brand-primary">
              <Plus size={16} /> <span className="hidden md:inline">New Paper</span>
            </button>
            {pdfUrl && (
              <button 
                onClick={() => window.open(pdfUrl!)} 
                className="btn-ghost"
              >
                <Share2 size={16} /> <span className="hidden md:inline">Share</span>
              </button>
            )}
            <button 
              onClick={() => pdfUrl && window.open(pdfUrl)} 
              disabled={!pdfUrl}
              className="btn-primary"
            >
              <Download size={16} /> <span className="hidden md:inline uppercase text-xs">Export PDF</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 relative overflow-hidden flex flex-col p-6 gap-6">
            
            <AnimatePresence mode="wait">
              {isHistoryOpen ? (
                <motion.div 
                  key="history"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="absolute inset-0 p-8 flex flex-col gap-8 bg-brand-bg z-30 overflow-y-auto custom-scrollbar"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-3xl font-black font-outfit tracking-tighter text-slate-900">Research Vault</h2>
                      <p className="text-slate-400 font-medium text-sm italic">Architecture archives</p>
                    </div>
                    <button onClick={() => setIsHistoryOpen(false)} className="p-3 hover:bg-white border border-slate-200 rounded-full transition-all">
                      <X size={24} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                    {isLoadingHistory ? (
                      <div className="col-span-full py-20 flex flex-col items-center gap-4">
                        <Loader2 className="animate-spin text-brand-primary" size={48} />
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Processing...</p>
                      </div>
                    ) : history.length === 0 ? (
                      <div className="col-span-full py-20 flex flex-col items-center gap-6 opacity-20">
                        <BookOpen size={80} className="text-brand-primary" />
                        <p className="text-xl font-bold font-outfit uppercase tracking-tighter">The vault is currently empty.</p>
                      </div>
                    ) : (
                      history.map((item, idx) => (
                        <motion.div 
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          whileHover={{ scale: 1.02 }}
                          className={`glass-card p-6 cursor-pointer group flex flex-col gap-4 border ${currentPaperId === item.id ? 'ring-2 ring-brand-primary/20 border-brand-primary/30' : 'hover:border-brand-primary/20'}`}
                          onClick={() => handleLoadFromHistory(item.id)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-brand-primary/5 rounded-xl text-brand-primary">
                              {item.long_form ? <Sparkles size={16} /> : <FileText size={16} />}
                            </div>
                            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-black">{item.style} MODE</span>
                          </div>
                          <h3 className="text-base font-bold line-clamp-2 leading-tight pr-4">{item.title}</h3>
                          <div className="mt-auto flex items-center justify-between pt-4 border-t border-slate-100">
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-wide">
                              <Calendar size={12} /> {formatDate(item.created_at)}
                            </div>
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-8 overflow-hidden">
                  <div className="flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar xl:col-span-4">
                    <motion.div 
                      key="config-card"
                      initial={{ opacity: 0, x: -30 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="glass-card p-8 space-y-6"
                    >
                      <div className="space-y-1">
                        <h2 className="text-2xl font-black font-outfit tracking-tighter text-slate-900 leading-none">Paper Blueprint</h2>
                        <p className="text-xs text-slate-400 font-medium">Define the theme and depth of your research</p>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">
                           RESEARCH ABSTRACT / PROMPT
                        </label>
                        <textarea
                          className="glass-input w-full h-32 resize-none text-base font-medium leading-normal"
                          placeholder="Describe the research topic in detail..."
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                          disabled={isGenerating}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Model Engine</label>
                          <div className="flex p-1 bg-slate-100 rounded-xl gap-1 shadow-inner">
                            <button onClick={() => setSource('groq')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-black uppercase transition-all shadow-sm ${source === 'groq' ? 'bg-brand-primary text-white' : 'text-slate-400'}`}>
                               <BrainCircuit size={14} /> Cloud
                            </button>
                            <button onClick={() => setSource('ollama')} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-[10px] font-black uppercase transition-all shadow-sm ${source === 'ollama' ? 'bg-white text-slate-400' : 'text-slate-400'}`}>
                               <Cpu size={14} /> Local
                            </button>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Generation Mode</label>
                          <div onClick={() => !isGenerating && setLongForm(!longForm)} className={`flex items-center h-[42px] px-4 rounded-xl border cursor-pointer transition-all shadow-sm ${longForm ? 'border-brand-primary/30 bg-white' : 'border-slate-100 bg-slate-50'}`}>
                            <input 
                              type="checkbox" 
                              checked={longForm} 
                              onChange={() => {}} 
                              className="w-4 h-4 accent-brand-primary mr-3 pointer-events-none" 
                            />
                            <span className="text-[10px] font-black uppercase tracking-tight text-slate-600">
                               High Quality (6+ Pages)
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Format Template</label>
                          <select 
                            className="glass-input w-full h-[42px] font-bold text-xs shadow-sm bg-white"
                            value={style}
                            onChange={(e) => setStyle(e.target.value)}
                            disabled={isGenerating}
                          >
                            <option value="ieee">IEEE 2-Column Journal</option>
                            <option value="acm">ACM SIGGRAPH</option>
                          </select>
                        </div>
                        <div className="flex items-end">
                           <div className="h-[42px] w-full flex items-center justify-center gap-2 bg-slate-100 text-[10px] text-slate-400 font-black uppercase tracking-widest rounded-xl border border-slate-200">
                               {longForm ? (
                                 <><span className="text-brand-primary animate-pulse">⌛</span> DEEP SYNTHESIS</>
                               ) : (
                                 <><Sparkles size={14} /> EXPRESS</>
                               )}
                           </div>
                        </div>
                      </div>

                      <button
                        onClick={handleGenerate}
                        disabled={isGenerating || !prompt}
                        className="btn-primary w-full h-14 text-sm font-black tracking-widest uppercase"
                      >
                        {isGenerating ? (
                          <><Loader2 className="animate-spin" size={20} /> <span>GENERATING PAPER...</span></>
                        ) : (
                          <><Send size={18} /> <span>Generate Research Paper</span></>
                        )}
                      </button>

                      {error && (
                        <div className="flex items-center gap-3 text-rose-500 bg-rose-500/5 p-4 rounded-xl border border-rose-500/10 shadow-sm animate-shake">
                          <AlertCircle size={18} className="shrink-0" />
                          <p className="text-[11px] font-bold leading-tight">{error}</p>
                        </div>
                      )}
                    </motion.div>
                  </div>

                  {/* Right Pane: Document IDE */}
                  <div className="flex flex-col overflow-hidden relative xl:col-span-8">
                    <motion.div 
                      key="document-card"
                      initial={{ opacity: 0, x: 30 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="glass-card h-full flex flex-col overflow-hidden shadow-xl"
                    >
                      {/* Sub-Header Toolbar */}
                      <div className="p-4 bg-white shrink-0 border-b border-slate-100 flex items-center justify-between shadow-sm z-20">
                        <div className="flex p-1 bg-slate-100 rounded-lg gap-1">
                          <button onClick={() => setActiveTab('preview')} className={`flex items-center gap-2 px-6 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${activeTab === 'preview' ? 'bg-white text-brand-primary shadow-sm' : 'text-slate-400'}`}>PREVIEW</button>
                          <button onClick={() => setActiveTab('editor')} className={`flex items-center gap-2 px-6 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${activeTab === 'editor' ? 'bg-white text-brand-primary shadow-sm' : 'text-slate-400'}`}>EDITOR</button>
                        </div>
                        
                        {activeTab === 'editor' && latex && (
                          <div className="flex items-center gap-3 flex-1 px-8">
                            <div className="relative flex-1 group">
                                <Wand2 className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-primary group-focus-within:scale-110 transition-transform" size={18} />
                                <input 
                                  value={tweakPrompt}
                                  onChange={(e) => setTweakPrompt(e.target.value)}
                                  placeholder="What LaTeX snippet do you need? (e.g., a 3x3 table, a figure block...)"
                                  disabled={isEnhancing}
                                  className="w-full bg-white border-2 border-slate-100 focus:border-brand-primary/40 focus:ring-4 focus:ring-brand-primary/5 rounded-full pl-12 pr-32 py-3 text-sm font-semibold outline-none transition-all shadow-sm placeholder:text-slate-300"
                                  onKeyDown={(e) => e.key === 'Enter' && handleEnhance()}
                                />
                                <button 
                                  onClick={handleEnhance}
                                  disabled={!tweakPrompt || isEnhancing}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-900 hover:bg-brand-primary text-white text-[10px] font-black px-5 py-2 rounded-full transition-all uppercase tracking-wider shadow-lg hover:scale-105 active:scale-95"
                                >
                                  {isEnhancing ? <Loader2 className="animate-spin" size={12} /> : 'GENERATE'}
                                </button>
                            </div>
                            <div className="flex items-center gap-2">
                               <button onClick={handleRecompile} disabled={isGenerating} className="flex items-center gap-2 text-[10px] bg-brand-primary text-white px-5 py-2.5 rounded-xl shadow-md transition-all font-black uppercase tracking-widest hover:scale-105 active:scale-95">
                                 {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} RE-COMPILE
                               </button>
                            </div>
                          </div>
                        )}
                        
                        {activeTab === 'preview' && <div className="text-[10px] font-black text-slate-300 tracking-[0.3em] uppercase transform translate-x-4">PAPER PREVIEW</div>}
                      </div>

                      <div className="flex-1 bg-white relative overflow-hidden flex h-full">
                        {/* EXPLORER PANE: Files or Outline */}
                        <AnimatePresence>
                          {activeTab === 'editor' && isFileTreeOpen && (
                            <motion.div 
                              initial={{ width: 0, opacity: 0 }}
                              animate={{ width: 220, opacity: 1 }}
                              exit={{ width: 0, opacity: 0 }}
                              className="border-r border-slate-100 bg-slate-50/50 flex flex-col overflow-hidden shrink-0"
                            >
                                {/* Explorer Toggle Switch */}
                                <div className="p-3 bg-white border-b border-slate-100 flex gap-1">
                                    <button 
                                      onClick={() => setExplorerTab('files')}
                                      className={`flex-1 py-1.5 rounded-md flex items-center justify-center gap-2 text-[9px] font-black uppercase tracking-tight transition-all ${explorerTab === 'files' ? 'bg-brand-primary text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                                    >
                                      <FolderTree size={12} /> Files
                                    </button>
                                    <button 
                                      onClick={() => setExplorerTab('outline')}
                                      className={`flex-1 py-1.5 rounded-md flex items-center justify-center gap-2 text-[9px] font-black uppercase tracking-tight transition-all ${explorerTab === 'outline' ? 'bg-brand-primary text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                                    >
                                      <List size={12} /> Outline
                                    </button>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                                   {explorerTab === 'files' ? (
                                      <div className="space-y-2">
                                         <div className="p-2 border-b border-slate-100 flex items-center justify-between text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                            <span>STORAGE</span>
                                            <button onClick={() => fileInputRef.current?.click()} className="text-brand-primary hover:bg-brand-primary/10 p-1.5 rounded-md transition-all shadow-sm"><Plus size={16} /></button>
                                            <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} accept="image/*" />
                                         </div>
                                         <div className="flex items-center gap-3 text-brand-primary p-2 bg-white rounded-lg border border-brand-primary/10 shadow-sm">
                                            <FileText size={16} />
                                            <span className="text-[11px] font-bold truncate">main.tex</span>
                                         </div>
                                         {files.map(file => (
                                            <div key={file.name} className="flex items-center gap-3 text-slate-500 p-2 bg-white/40 hover:bg-white hover:shadow-sm rounded-lg transition-all border border-transparent hover:border-slate-100 group">
                                               <ImageIcon size={16} className="text-emerald-500 transition-transform group-hover:scale-110" />
                                               <div className="flex-1 truncate">
                                                  {editingFile?.old === file.name ? (
                                                    <input 
                                                      autoFocus
                                                      value={editingFile.new}
                                                      onChange={(e) => setEditingFile({...editingFile, new: e.target.value})}
                                                      onBlur={handleRename}
                                                      onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                                                      className="w-full bg-slate-100 border border-brand-primary/20 rounded px-1 text-[11px] font-medium outline-none"
                                                    />
                                                  ) : (
                                                    <span 
                                                      className="text-[11px] font-semibold truncate cursor-pointer hover:text-brand-primary transition-colors"
                                                      onClick={() => currentPaperId && setPreviewFile(getFileUrl(currentPaperId, file.name))}
                                                    >
                                                      {file.name}
                                                    </span>
                                                  )}
                                               </div>
                                               <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                  <button onClick={() => setEditingFile({old: file.name, new: file.name})} className="p-1 hover:text-brand-primary transition-colors" title="Rename"><Edit3 size={12} /></button>
                                                  <button onClick={() => handleDelete(file.name)} className="p-1 hover:text-rose-500 transition-colors" title="Delete"><Trash2 size={12} /></button>
                                               </div>
                                            </div>
                                         ))}
                                      </div>
                                   ) : (
                                      <div className="space-y-4">
                                         <div className="p-2 border-b border-slate-100 text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4">
                                            <span>CONTENT MAP</span>
                                         </div>
                                         {outline.length === 0 ? (
                                            <div className="py-10 text-center opacity-20">
                                               <Search size={24} className="mx-auto mb-2" />
                                               <p className="text-[10px] font-bold uppercase tracking-widest">No sections found</p>
                                            </div>
                                         ) : (
                                            <div className="space-y-1">
                                               {outline.map(item => (
                                                  <button 
                                                    key={item.id}
                                                    onClick={() => scrollToLine(item.line)}
                                                    className={`w-full text-left p-2 rounded-lg transition-all flex items-start gap-2 group hover:bg-white hover:shadow-sm ${item.type === 'subsection' ? 'pl-6 border-l border-slate-100 ml-1' : 'border-none'}`}
                                                  >
                                                     {item.type === 'section' && <ChevronDown size={12} className="mt-0.5 text-brand-primary group-hover:rotate-0 -rotate-90 transition-transform" />}
                                                     <span className={`text-[11px] truncate leading-tight ${item.type === 'section' ? 'font-black text-slate-700' : 'font-bold text-slate-400'}`}>
                                                        {item.title}
                                                     </span>
                                                  </button>
                                               ))}
                                            </div>
                                         )}
                                      </div>
                                   )}
                                </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="flex-1 relative h-full overflow-hidden">
                          <AnimatePresence mode="wait">
                            {activeTab === 'preview' ? (
                              <motion.div key="preview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full h-full">
                                {isGenerating ? (
                                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-10 bg-white z-20">
                                    <div className="relative">
                                      <div className="w-32 h-32 border-4 border-slate-50 rounded-full animate-ping absolute -inset-4" />
                                      <Loader2 size={80} className="animate-spin text-brand-primary" />
                                    </div>
                                    <h3 className="text-3xl font-black font-outfit uppercase tracking-tighter">RENDERING...</h3>
                                  </div>
                                ) : pdfUrl ? (
                                  <iframe src={pdfUrl} className="w-full h-full border-none shadow-inner" />
                                ) : (
                                  <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-8">
                                    <div className="p-8 bg-slate-50 rounded-[3rem] border border-slate-100 transform -rotate-3"><FileText size={100} className="text-brand-primary/20" /></div>
                                    <p className="text-2xl font-black font-outfit uppercase tracking-tighter text-slate-300">Architecture Void</p>
                                  </div>
                                )}
                              </motion.div>
                            ) : (
                              <motion.div key="editor" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full h-full relative overflow-y-auto custom-scrollbar bg-white" ref={editorRef}>
                                <button onClick={() => setIsFileTreeOpen(!isFileTreeOpen)} className="absolute left-0 top-1/2 -translate-y-1/2 z-50 bg-white border border-slate-200 shadow-md p-1.5 rounded-full text-slate-400 hover:text-brand-primary transition-all">
                                  {isFileTreeOpen ? <ChevronRight size={14} className="rotate-180" /> : <ChevronRight size={14} />}
                                </button>
                                <div className="h-full min-h-full latex-editor">
                                  <Editor
                                    value={latex}
                                    onValueChange={code => setLatex(code)}
                                    highlight={code => highlight(code, languages.latex, 'latex')}
                                    padding={32}
                                    className="font-mono text-[13px] text-slate-700 min-h-full h-auto"
                                    style={{ fontFamily: '"Fira code", "Fira Mono", monospace' }}
                                  />
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </div>
              )}
            </AnimatePresence>

          </div>
        </div>

        {/* Global Image Preview Overlay */}
        <AnimatePresence>
          {previewFile && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-20"
              onClick={() => setPreviewFile(null)}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative bg-white p-4 rounded-3xl shadow-2xl max-w-4xl max-h-full overflow-hidden flex flex-col items-center"
                onClick={e => e.stopPropagation()}
              >
                <button onClick={() => setPreviewFile(null)} className="absolute top-6 right-6 p-2 bg-slate-100 hover:bg-slate-200 rounded-full transition-all text-slate-600 z-10"><X size={20} /></button>
                <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 mb-4 w-full text-center">
                   <p className="text-xs font-black uppercase text-slate-400 tracking-widest">Asset Inspect</p>
                </div>
                <img src={previewFile} alt="Preview" className="w-auto h-auto max-h-[70vh] rounded-xl shadow-lg border border-slate-100" />
                <p className="mt-6 text-[10px] font-black uppercase text-slate-300 tracking-[0.3em]">Viewed via Local Session Storage</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SNIPPET PREVIEW MODAL */}
        <AnimatePresence>
          {isSnippetModalOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-12"
              onClick={() => setIsSnippetModalOpen(false)}
            >
              <motion.div 
                initial={{ scale: 0.95, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 20 }}
                className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
                onClick={e => e.stopPropagation()}
              >
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-brand-primary/10 rounded-xl text-brand-primary">
                         <Wand2 size={20} />
                      </div>
                      <div>
                         <h3 className="text-base font-black font-outfit uppercase tracking-tighter text-slate-900 line-clamp-1">AI-Generated Snippet</h3>
                         <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Ready for manual insertion</p>
                      </div>
                   </div>
                   <button onClick={() => setIsSnippetModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-all text-slate-400"><X size={20} /></button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 bg-slate-950 custom-scrollbar">
                   <pre className="font-mono text-xs text-emerald-400 selection:bg-emerald-500/20 leading-relaxed">
                      <code>{snippetResult}</code>
                   </pre>
                </div>

                <div className="p-6 border-t border-slate-100 bg-white flex items-center justify-between">
                   <p className="text-[10px] text-slate-400 font-medium italic">Place this code block directly into your main.tex</p>
                   <div className="flex items-center gap-3">
                      <button 
                        onClick={handleCopyToClipboard}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase transition-all shadow-lg ${isCopied ? 'bg-emerald-500 text-white' : 'bg-brand-primary text-white hover:scale-105 active:scale-95'}`}
                      >
                         {isCopied ? <><Check size={16} /> COPIED!</> : <><Copy size={16} /> COPY SNIPPET</>}
                      </button>
                      <button onClick={() => setIsSnippetModalOpen(false)} className="px-6 py-2.5 rounded-xl text-xs font-black uppercase border border-slate-200 text-slate-400 hover:bg-slate-50 transition-all">Close</button>
                   </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>
    </div>
  );
};

export default App;
