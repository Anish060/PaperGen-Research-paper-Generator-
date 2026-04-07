import axios from 'axios';

export interface PaperHistoryItem {
    id: number;
    title: string;
    prompt: string;
    style: string;
    long_form: boolean;
    created_at: string;
}

export interface PaperDetail extends PaperHistoryItem {
    latex_content: string;
}

export interface PaperFile {
    name: string;
    type: string;
}

interface GenerateResponse {
    success: boolean;
    id: number | null;
    latex: string;
    message: string;
}

axios.defaults.baseURL = 'http://localhost:5000';

export const generatePaper = async (
    prompt: string, 
    style: string, 
    longForm: boolean = false, 
    source: string = 'groq'
): Promise<{ latex: string, id: number | null }> => {
    try {
        const response = await axios.post<GenerateResponse>('/api/papers/generate', { 
            prompt, style, longForm, source 
        });
        return { latex: response.data.latex, id: response.data.id };
    } catch (error: any) {
        console.error('API Error:', error);
        const detail = error.response?.data?.error || error.message;
        throw new Error(detail);
    }
};

export const fetchHistory = async (): Promise<PaperHistoryItem[]> => {
    try {
        const response = await axios.get<PaperHistoryItem[]>('/api/papers');
        return response.data;
    } catch (error: any) {
        console.error('History Fetch Error:', error);
        throw new Error('Failed to load history');
    }
};

export const getPaperById = async (id: number): Promise<PaperDetail> => {
    try {
        const response = await axios.get<PaperDetail>(`/api/papers/${id}`);
        return response.data;
    } catch (error: any) {
        console.error('Paper Detail Fetch Error:', error);
        throw new Error('Failed to load paper details');
    }
};

export const updatePaper = async (id: number, latex: string): Promise<void> => {
    try {
        await axios.put(`/api/papers/${id}`, { latex_content: latex });
    } catch (error: any) {
        console.error('Update Paper Error:', error);
        throw new Error('Failed to save paper changes');
    }
};

export const enhancePaper = async (latex: string, prompt: string, source: string): Promise<string> => {
    try {
        const response = await axios.post<{ latex: string }>('/api/papers/enhance', { latex, prompt, source });
        return response.data.latex;
    } catch (error: any) {
        console.error('Enhance API Error:', error);
        throw new Error('Failed to enhance paper with AI');
    }
};

export const uploadFile = async (id: number, file: File): Promise<void> => {
    try {
        const formData = new FormData();
        formData.append('file', file);
        await axios.post(`/api/papers/${id}/upload`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    } catch (error: any) {
        console.error('Upload API Error:', error);
        throw new Error('Failed to upload file');
    }
};

export const renameFile = async (id: number, oldName: string, newName: string): Promise<void> => {
    try {
        await axios.patch(`/api/papers/${id}/files/${oldName}`, { newName });
    } catch (error: any) {
        console.error('Rename API Error:', error);
        throw new Error('Failed to rename file');
    }
};

export const deleteFile = async (id: number, filename: string): Promise<void> => {
    try {
        await axios.delete(`/api/papers/${id}/files/${filename}`);
    } catch (error: any) {
        console.error('Delete API Error:', error);
        throw new Error('Failed to delete file');
    }
};

export const fetchFiles = async (id: number): Promise<PaperFile[]> => {
    try {
        const response = await axios.get<PaperFile[]>(`/api/papers/${id}/files`);
        return response.data;
    } catch (error: any) {
        console.error('Files Fetch Error:', error);
        throw new Error('Failed to fetch files');
    }
};

export const getFileUrl = (id: number, filename: string): string => {
    return `/api/papers/${id}/files/${filename}`;
};

export const compileToPdf = async (latex: string, id: number | null = null): Promise<Blob> => {
    try {
        const response = await axios.post('/api/papers/compile', { latex, id }, {
            responseType: 'blob'
        });
        return response.data;
    } catch (error: any) {
        console.error('Compilation Error:', error);
        const detail = error.response?.data?.error || error.message;
        throw new Error(detail);
    }
};
