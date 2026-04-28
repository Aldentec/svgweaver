export type GenerationMode = "icon" | "creative" | "auto";

export interface SvgweaverConfig {
  output?: string;
  model?: string;
  maxTokens?: number;
  mode?: GenerationMode;
}

export interface CliOptions {
  output: string;
  model: string;
  maxTokens: number;
  dryRun: boolean;
  temperature: number;
  topP: number;
  retry: number;
  mode: GenerationMode;
}

export interface OllamaMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface OllamaChatRequest {
  model: string;
  messages: OllamaMessage[];
  stream: boolean;
  options?: {
    temperature?: number;
    top_p?: number;
    num_ctx?: number;
  };
}

export interface OllamaChatResponse {
  model: string;
  message: OllamaMessage;
  done: boolean;
}

export interface GenerateOptions {
  temperature: number;
  topP: number;
  maxRetries: number;
  mode: GenerationMode;
}

export interface ProjectFile {
  path: string;
  content: string;
}

export interface InteractiveOptions {
  projectDir: string;
  model: string;
  maxTokens: number;
  temperature: number;
  topP: number;
  maxRetries: number;
  mode: GenerationMode;
}
