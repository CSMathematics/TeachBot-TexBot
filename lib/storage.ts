/**
 * Local Storage Layer for EduTeX
 * 
 * This replaces Supabase/Prisma with localStorage (browser) or file I/O (future Rust/Tauri port).
 * All data is stored as JSON in localStorage with keys prefixed by 'edutex:'.
 * 
 * For future Rust port: replace localStorage calls with Tauri file I/O commands.
 */

// ─── Types (mirroring Prisma schema) ────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'PLATFORM_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'INDEPENDENT_USER';
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  stripeCustomerId: string | null;
  subscriptionPlan: 'FREE' | 'PRO' | 'ENTERPRISE';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  workspaceId: string;
  role: 'PLATFORM_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'INDEPENDENT_USER';
  createdAt: string;
}

export interface Syllabus {
  id: string;
  name: string;
  description: string | null;
  gradeLevel: string | null;
  type: 'SYSTEM' | 'ORGANIZATION' | 'PERSONAL';
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  ownerId: string | null;
  workspaceId: string | null;
  clonedFromId: string | null;
}

export interface SyllabusNode {
  id: string;
  syllabusId: string;
  parentId: string | null;
  title: string;
  nodeType: string; // FIELD, CHAPTER, SECTION, PARAGRAPH, EXERCISE_GROUP, CONTENT_ITEM
  contentType: string | null; // THEORY, METHODOLOGY
  orderIndex: number;
  metadata: Record<string, unknown> | null;
  prerequisites: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseType {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  ownerId: string | null;
  workspaceId: string | null;
  createdAt: string;
}

export interface Exercise {
  id: string;
  title: string | null;
  content: string;
  difficulty: number;
  typeId: string | null;
  hasSolution: boolean;
  solution: string | null;
  description: string | null;
  bibliography: string | null;
  tags: string[] | null;
  usageStatistics: number;
  isPublic: boolean;
  ownerId: string | null;
  workspaceId: string | null;
  topicId: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Storage Keys ──────────────────────────────────────────────────

const PREFIX = 'edutex:';

const KEYS = {
  users: `${PREFIX}users`,
  workspaces: `${PREFIX}workspaces`,
  workspaceMembers: `${PREFIX}workspace_members`,
  syllabuses: `${PREFIX}syllabuses`,
  syllabusNodes: `${PREFIX}syllabus_nodes`,
  exerciseTypes: `${PREFIX}exercise_types`,
  exercises: `${PREFIX}exercises`,
  currentUserId: `${PREFIX}current_user_id`,
  settings: `${PREFIX}settings`,
} as const;

// ─── Generic Storage Helpers ───────────────────────────────────────

function read<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to write to localStorage (${key}):`, e);
  }
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

// ─── Current User (Default Local User) ─────────────────────────────

const DEFAULT_USER: User = {
  id: 'local-user-1',
  email: 'local@edutex.app',
  name: 'Local User',
  role: 'TEACHER',
  createdAt: nowISO(),
  updatedAt: nowISO(),
};

export function getCurrentUser(): User {
  const userId = localStorage.getItem(KEYS.currentUserId);
  if (userId) {
    const users = read<User[]>(KEYS.users, []);
    const user = users.find(u => u.id === userId);
    if (user) return user;
  }
  // Ensure default user exists
  const users = read<User[]>(KEYS.users, []);
  if (!users.find(u => u.id === DEFAULT_USER.id)) {
    write(KEYS.users, [...users, DEFAULT_USER]);
  }
  localStorage.setItem(KEYS.currentUserId, DEFAULT_USER.id);
  return DEFAULT_USER;
}

export function setCurrentUser(userId: string): void {
  localStorage.setItem(KEYS.currentUserId, userId);
}

// ─── Users ─────────────────────────────────────────────────────────

export function getUsers(): User[] {
  return read(KEYS.users, []);
}

export function getUserById(id: string): User | undefined {
  return getUsers().find(u => u.id === id);
}

// ─── Workspaces ────────────────────────────────────────────────────

export function getWorkspaces(): Workspace[] {
  return read(KEYS.workspaces, []);
}

export function getWorkspaceById(id: string): Workspace | undefined {
  return getWorkspaces().find(w => w.id === id);
}

export function createWorkspace(data: Omit<Workspace, 'id' | 'createdAt' | 'updatedAt'>): Workspace {
  const workspaces = getWorkspaces();
  const newWorkspace: Workspace = {
    ...data,
    id: generateId(),
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  write(KEYS.workspaces, [...workspaces, newWorkspace]);
  return newWorkspace;
}

// ─── Syllabuses ────────────────────────────────────────────────────

export function getSyllabuses(): Syllabus[] {
  return read(KEYS.syllabuses, []);
}

export function getSyllabusById(id: string): Syllabus | undefined {
  return getSyllabuses().find(s => s.id === id);
}

export function getSyllabusesByOwner(ownerId: string): Syllabus[] {
  return getSyllabuses().filter(s => s.ownerId === ownerId);
}

export function createSyllabus(data: Omit<Syllabus, 'id' | 'createdAt' | 'updatedAt'>): Syllabus {
  const syllabuses = getSyllabuses();
  const newSyllabus: Syllabus = {
    ...data,
    id: generateId(),
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  write(KEYS.syllabuses, [...syllabuses, newSyllabus]);
  return newSyllabus;
}

export function updateSyllabus(id: string, data: Partial<Syllabus>): Syllabus | null {
  const syllabuses = getSyllabuses();
  const idx = syllabuses.findIndex(s => s.id === id);
  if (idx === -1) return null;
  const updated = { ...syllabuses[idx], ...data, updatedAt: nowISO() };
  syllabuses[idx] = updated;
  write(KEYS.syllabuses, syllabuses);
  return updated;
}

export function deleteSyllabus(id: string): boolean {
  const syllabuses = getSyllabuses();
  const filtered = syllabuses.filter(s => s.id !== id);
  if (filtered.length === syllabuses.length) return false;
  write(KEYS.syllabuses, filtered);
  // Also delete nodes
  const nodes = getSyllabusNodes();
  write(KEYS.syllabusNodes, nodes.filter(n => n.syllabusId !== id));
  return true;
}

// ─── Syllabus Nodes ────────────────────────────────────────────────

export function getSyllabusNodes(): SyllabusNode[] {
  return read(KEYS.syllabusNodes, []);
}

export function getSyllabusNodesBySyllabus(syllabusId: string): SyllabusNode[] {
  return getSyllabusNodes().filter(n => n.syllabusId === syllabusId);
}

export function getSyllabusNodesByParent(parentId: string | null): SyllabusNode[] {
  return getSyllabusNodes().filter(n => n.parentId === parentId);
}

export function createSyllabusNode(data: Omit<SyllabusNode, 'id' | 'createdAt' | 'updatedAt'>): SyllabusNode {
  const nodes = getSyllabusNodes();
  const newNode: SyllabusNode = {
    ...data,
    id: generateId(),
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  write(KEYS.syllabusNodes, [...nodes, newNode]);
  return newNode;
}

export function updateSyllabusNode(id: string, data: Partial<SyllabusNode>): SyllabusNode | null {
  const nodes = getSyllabusNodes();
  const idx = nodes.findIndex(n => n.id === id);
  if (idx === -1) return null;
  const updated = { ...nodes[idx], ...data, updatedAt: nowISO() };
  nodes[idx] = updated;
  write(KEYS.syllabusNodes, nodes);
  return updated;
}

export function deleteSyllabusNode(id: string): boolean {
  const nodes = getSyllabusNodes();
  const filtered = nodes.filter(n => n.id !== id);
  if (filtered.length === nodes.length) return false;
  write(KEYS.syllabusNodes, filtered);
  // Cascade delete children
  const children = nodes.filter(n => n.parentId === id);
  for (const child of children) {
    deleteSyllabusNode(child.id);
  }
  return true;
}

// ─── Exercise Types ────────────────────────────────────────────────

export function getExerciseTypes(): ExerciseType[] {
  return read(KEYS.exerciseTypes, []);
}

export function createExerciseType(data: Omit<ExerciseType, 'id' | 'createdAt'>): ExerciseType {
  const types = getExerciseTypes();
  const newType: ExerciseType = {
    ...data,
    id: generateId(),
    createdAt: nowISO(),
  };
  write(KEYS.exerciseTypes, [...types, newType]);
  return newType;
}

export function deleteExerciseType(id: string): boolean {
  const types = getExerciseTypes();
  const filtered = types.filter(t => t.id !== id);
  if (filtered.length === types.length) return false;
  write(KEYS.exerciseTypes, filtered);
  return true;
}

// ─── Exercises ──────────────────────────────────────────────────────

export function getExercises(): Exercise[] {
  return read(KEYS.exercises, []);
}

export function getExerciseById(id: string): Exercise | undefined {
  return getExercises().find(e => e.id === id);
}

export function getExercisesByOwner(ownerId: string): Exercise[] {
  return getExercises().filter(e => e.ownerId === ownerId);
}

export function getExercisesByTopic(topicId: string): Exercise[] {
  return getExercises().filter(e => e.topicId === topicId);
}

export function createExercise(data: Omit<Exercise, 'id' | 'createdAt' | 'updatedAt'>): Exercise {
  const exercises = getExercises();
  const newExercise: Exercise = {
    ...data,
    id: generateId(),
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  write(KEYS.exercises, [...exercises, newExercise]);
  return newExercise;
}

export function updateExercise(id: string, data: Partial<Exercise>): Exercise | null {
  const exercises = getExercises();
  const idx = exercises.findIndex(e => e.id === id);
  if (idx === -1) return null;
  const updated = { ...exercises[idx], ...data, updatedAt: nowISO() };
  exercises[idx] = updated;
  write(KEYS.exercises, exercises);
  return updated;
}

export function deleteExercise(id: string): boolean {
  const exercises = getExercises();
  const filtered = exercises.filter(e => e.id !== id);
  if (filtered.length === exercises.length) return false;
  write(KEYS.exercises, filtered);
  return true;
}

// ─── Initialize Default Data ───────────────────────────────────────

export function initializeDefaultData(): void {
  // Default user already handled in getCurrentUser()
  
  // Default exercise types (from Prisma seed / Exercise_Types.json)
  const types = getExerciseTypes();
  if (types.length === 0) {
    const defaultTypes: Omit<ExerciseType, 'id' | 'createdAt'>[] = [
      { name: 'Απόδειξη', description: 'Απόδειξη θεωρήματος/προτάσεως', isSystem: true, ownerId: null, workspaceId: null },
      { name: 'Εφαρμογή', description: 'Εφαρμογή θεωρίας σε άσκηση', isSystem: true, ownerId: null, workspaceId: null },
      { name: 'Πρόβλημα', description: 'Πρόβλημα πολλαπλών βημάτων', isSystem: true, ownerId: null, workspaceId: null },
      { name: 'Εξέταση', description: 'Άσκηση τύπου εξετάσεων', isSystem: true, ownerId: null, workspaceId: null },
      { name: 'Εργαστήριο', description: 'Εργαστηριακή άσκηση', isSystem: true, ownerId: null, workspaceId: null },
    ];
    for (const t of defaultTypes) {
      createExerciseType(t);
    }
  }
}

// ─── Export/Import (for backup/migration) ──────────────────────────

export function exportAllData(): string {
  return JSON.stringify({
    users: getUsers(),
    workspaces: getWorkspaces(),
    workspaceMembers: read(KEYS.workspaceMembers, []),
    syllabuses: getSyllabuses(),
    syllabusNodes: getSyllabusNodes(),
    exerciseTypes: getExerciseTypes(),
    exercises: getExercises(),
    settings: read(KEYS.settings, {}),
    exportedAt: nowISO(),
  }, null, 2);
}

export function importAllData(json: string): boolean {
  try {
    const data = JSON.parse(json);
    if (data.users) write(KEYS.users, data.users);
    if (data.workspaces) write(KEYS.workspaces, data.workspaces);
    if (data.workspaceMembers) write(KEYS.workspaceMembers, data.workspaceMembers);
    if (data.syllabuses) write(KEYS.syllabuses, data.syllabuses);
    if (data.syllabusNodes) write(KEYS.syllabusNodes, data.syllabusNodes);
    if (data.exerciseTypes) write(KEYS.exerciseTypes, data.exerciseTypes);
    if (data.exercises) write(KEYS.exercises, data.exercises);
    if (data.settings) write(KEYS.settings, data.settings);
    if (data.currentUserId) localStorage.setItem(KEYS.currentUserId, data.currentUserId);
    return true;
  } catch (e) {
    console.error('Import failed:', e);
    return false;
  }
}

// ─── Clear All Data (for testing) ──────────────────────────────────

export function clearAllData(): void {
  Object.values(KEYS).forEach(key => localStorage.removeItem(key));
}