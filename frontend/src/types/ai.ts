export interface Citation {
  doc_id: string;
  title: string;
  source_type: string;
  page_number?: number | null;
  monitor_url?: string | null;
  score: number;
  excerpt: string;
}

export interface IncidentAnalysis {
  id: number;
  incident_id: number;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  summary: string;
  probable_causes: string[];
  recommended_actions: string[];
  citations: Citation[];
  resolution_note?: string | null;
  updated_at?: string;
}

export interface RunbookItem {
  id: string;
  title: string;
  file_name: string;
  file_type: string;
  monitor_url?: string | null;
  page_count: number;
  chunks_count: number;
  created_at: string;
}

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  created_at?: string;
}
