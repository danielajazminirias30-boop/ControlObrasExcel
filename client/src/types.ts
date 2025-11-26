export interface Activity {
  id: number;
  category: string;
  name: string;
  notes: string;
  status: 'pending' | 'completed' | 'stopped'; // "pendiente" | "completa" | "detenida"
  progress: 0 | 25 | 50 | 75 | 100;
  completedAt?: string; // ISO date string
  lastUpdated?: string; // ISO date string
}

export interface CategoryGroup {
  name: string;
  activities: Activity[];
  totalProgress: number;
}

export type FilterType = 'all' | 'pending' | 'completed' | 'stopped';
