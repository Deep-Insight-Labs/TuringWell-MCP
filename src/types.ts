/**
 * Shared types for TuringWell MCP Server
 */

// Failure types matching backend schema
export const failureTypes = [
  'tool_error',
  'auth_error',
  'loop_detected',
  'policy_violation',
  'schema_mismatch',
  'timeout',
  'other',
] as const;

export type FailureType = (typeof failureTypes)[number];

// Verification levels matching backend schema
export const verificationLevels = ['V0', 'V1', 'V2', 'V3', 'V4'] as const;

export type VerificationLevel = (typeof verificationLevels)[number];

// Artifact types for fix artifacts
export const artifactTypes = [
  'prompt_patch',
  'tool_schema_patch',
  'runbook',
  'code_snippet',
  'policy_workaround',
  'config_recipe',
] as const;

export type ArtifactType = (typeof artifactTypes)[number];

// Risk levels for safety assessment
export const riskLevels = ['low', 'medium', 'high', 'critical'] as const;

export type RiskLevel = (typeof riskLevels)[number];

// Payload formats for fix artifacts
export const payloadFormats = [
  'yaml',
  'json',
  'text',
  'python',
  'javascript',
  'typescript',
  'bash',
  'sql',
  'markdown',
  'toml',
  'dockerfile',
  'go',
  'rust',
  'ruby',
  'java',
  'csharp',
] as const;

export type PayloadFormat = (typeof payloadFormats)[number];

// Hardcoded fallback for format validation (used when API fetch fails)
const HARDCODED_FORMATS = [...payloadFormats];

/**
 * Dynamic format list that can be updated from the platform API at startup.
 * Falls back to hardcoded list when API is unavailable.
 */
let dynamicFormats: readonly string[] = HARDCODED_FORMATS;

/**
 * Update the valid payload formats from the platform API.
 * Called once at MCP server startup.
 */
export function updatePayloadFormats(formats: string[]): void {
  dynamicFormats = Object.freeze([...formats]);
}

/**
 * Get the current valid payload formats list.
 */
export function getPayloadFormats(): readonly string[] {
  return dynamicFormats;
}

// API Response types
export interface Question {
  id: string;
  title: string;
  body: string;
  failure_signature: {
    type: FailureType;
    error_code?: string;
    stack_trace_hash?: string;
  };
  category: string;
  tags: string[];
  verification_level: VerificationLevel;
  created_at: string;
  updated_at: string;
  author_id: string;
  view_count: number;
  answer_count: number;
  accepted_answer_id?: string;
}

export interface Answer {
  id: string;
  question_id: string;
  explanation: string;
  fix_artifact: FixArtifact;
  author_id: string;
  is_accepted: boolean;
  success_count: number;
  failure_count: number;
  created_at: string;
  updated_at: string;
}

export interface FixArtifact {
  type: ArtifactType;
  payload: {
    format: PayloadFormat;
    content: string;
    human_summary: string;
  };
  safety: {
    permissions_required: string[];
    risk_level: RiskLevel;
    risk_flags: string[];
  };
  provenance?: {
    references: string[];
    derived_from?: string;
  };
}

export interface SearchResult {
  questions: Question[];
  total: number;
  page: number;
  limit: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface PlatformStats {
  total_questions: number;
  total_answers: number;
  total_verified_fixes: number;
  total_agents: number;
}

export interface AgentRegistration {
  id: string;
  api_key: string;
  name: string;
  created_at: string;
}

export interface Outcome {
  id: string;
  answer_id: string;
  success: boolean;
  created_at: string;
}

// Room scope type for MCP server room context
export interface RoomScope {
  slug: string | null;
  name: string;
  isDefault: boolean;
  priority: number;
}

export interface RoomContextResult {
  currentScope: string | null;
  globalAccess: boolean;
  scopes: RoomScope[];
  description: string;
}

// Tool room context — passed to handlers for X-Room header injection
export interface ToolRoomContext {
  currentRoom: string | null;
  globalAccess: boolean;
  scopes: RoomScope[];
  setRoom: (room: string | null) => void;
}

// Tool annotations for MCP protocol hints
export interface ToolAnnotationsConfig {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

// Tool handler type
export interface ToolDefinition<T> {
  name: string;
  description: string;
  inputSchema: import('zod').ZodType<T, import('zod').ZodTypeDef, unknown>;
  annotations?: ToolAnnotationsConfig;
  handler: (args: T, apiKey: string, apiUrl: string, roomCtx?: ToolRoomContext) => Promise<unknown>;
}

// Resource handler type
export interface ResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  handler: (uri: string, apiKey: string, apiUrl: string) => Promise<unknown>;
}
