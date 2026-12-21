export interface LessonItem {
  id: string;
  number: string;
  slug: string;
  title: string;
  docPath: string;
  hasQuiz: boolean;
  codeFiles: string[];
  estTime: string;
  lessonType: string;
  languages: string;
  phaseNumber?: number;
  phaseName?: string;
}

export interface PhaseItem {
  number: number;
  dirName: string;
  name: string;
  estHours: number;
  lessons: LessonItem[];
}

export interface ResourceItem {
  id: string;
  category: 'projects' | 'practice' | 'cheatsheets' | 'manuals' | 'certifications' | 'interviews' | 'glossary' | 'lessons';
  subCategory?: string;
  title: string;
  summary?: string;
  docPath: string;
  source: 'curriculum' | 'lessons';
  extraFiles?: string[];
}

export interface CatalogData {
  totalPhases: number;
  totalModules: number;
  totalCurriculumHours: number;
  phases: PhaseItem[];
  projects: ResourceItem[];
  practice: ResourceItem[];
  cheatsheets: ResourceItem[];
  manuals: ResourceItem[];
  certifications: ResourceItem[];
  interviews: ResourceItem[];
  glossary: ResourceItem[];
  localLessons: ResourceItem[];
  figureProviders: Record<string, string[]>;
  figureScriptOrder: string[];
}

export interface PlacementArea {
  id: string;
  name: string;
  score: number;
  max: number;
}

export interface PlacementDetail {
  id: string;
  selected: string;
  correct: string;
  isCorrect: boolean;
  explanation: string;
}

export interface PlacementData {
  schemaVersion: number;
  submittedAt: string;
  gradedAt?: string;
  graded: boolean;
  totalScore: number;
  maxScore: number;
  entryPhase: number;
  entryPhaseName: string;
  recommendation: string;
  areas: PlacementArea[];
  answers: Record<string, string>;
  details: PlacementDetail[];
  interview: {
    why?: string;
    hoursPerWeek?: string;
    buildGoal?: string;
  };
}

export interface LearningState {
  exists: boolean;
  mission?: string;
  placement?: Record<string, string>;
  path?: Array<{ phase: number; name: string; status: string; estHours: string }>;
  progressLog?: Array<{ date: string; lesson: string; quiz: string; note: string }>;
  reviewQueue?: string[];
  raw?: string;
}

export interface ModuleCheckpoint {
  status: 'in_progress' | 'completed';
  scrollPct: number;
  lastVisitedAt: string;
  title?: string;
  route?: string;
  quizAnswers?: Record<number, number>;
  quizSubmitted?: boolean;
}

export interface QuestProgressState {
  solvedIds: string[];
  xp: number;
  levelCode: Record<string, string>;
  openedChests?: string[];
  bestTimes?: Record<string, number>;
}

export interface ProgressState {
  schemaVersion: number;
  updatedAt: string;
  lastActiveModule: string;
  lastRoute?: string;
  completedModules: string[];
  moduleQuizzes: Record<string, { score: number; total: number; completedAt: string }>;
  notes: Record<string, string>;
  checkpoints?: Record<string, ModuleCheckpoint>;
  quests?: QuestProgressState;
}

export interface VenvStatus {
  exists: boolean;
  pythonVersion: string | null;
  path: string;
  executable?: string;
  packages: string[];
}

export interface AppStateResponse {
  learning: LearningState;
  progress: ProgressState;
  placement: { exists: boolean; data?: PlacementData };
  venv: VenvStatus;
}

export interface QuizQuestion {
  stage?: string;
  question: string;
  options: string[];
  correct: number;
  explanation?: string;
}

export interface DirectoryChildEntry {
  name: string;
  title: string;
  path: string;
  entryType: 'directory' | 'file';
  ext?: string;
  childCount?: number;
  sizeBytes?: number;
}

export interface DocResponse {
  type?: 'directory' | 'file';
  kind: 'module' | 'file' | 'directory' | 'image';
  source: 'curriculum' | 'lessons' | 'playground';
  path: string;
  title?: string;
  readmePath?: string | null;
  readmeContent?: string | null;
  children?: DirectoryChildEntry[];
  rawUrl?: string;
  moduleId?: string;
  ext?: string;
  content?: string;
  moduleInfo?: LessonItem;
  quiz?: { questions: QuizQuestion[] } | null;
  codeFiles?: Array<{ path: string; name: string; content: string }>;
  prevModule?: { id: string; title: string } | null;
  nextModule?: { id: string; title: string } | null;
}

export type ActiveTab =
  | 'dashboard'
  | 'placement'
  | 'curriculum'
  | 'reader'
  | 'projects'
  | 'certifications'
  | 'playground';
