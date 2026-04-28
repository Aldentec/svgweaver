export type EventType =
  | "input"
  | "output"
  | "error"
  | "warning"
  | "info"
  | "progress"
  | "status"
  | "complete"
  | "cancel"
  | "abort"
  | "retry"
  | "prompt"
  | "command"
  | "*";

export interface Event<T = unknown> {
  type: EventType;
  payload: T;
  timestamp: number;
}

export interface InputEventPayload {
  text: string;
  raw: string;
}

export interface OutputEventPayload {
  svg: string;
  path?: string;
}

export interface ErrorEventPayload {
  message: string;
  code?: string;
  retryable: boolean;
}

export interface ProgressEventPayload {
  message: string;
  phase: "scan" | "generate" | "validate" | "write" | "idle";
  percent?: number;
}

export interface StatusEventPayload {
  message: string;
  state: EventEmitterState;
}

export interface InfoEventPayload {
  message: string;
  metadata?: Record<string, unknown>;
}

export interface WarningEventPayload {
  message: string;
  detail?: string;
}

export interface CompleteEventPayload {
  svg: string;
  path: string;
  duration: number;
  attempt: number;
}

export interface CancelEventPayload {
  reason: string;
}

export interface AbortEventPayload {
  reason: string;
}

export interface RetryEventPayload {
  attempt: number;
  maxRetries: number;
  lastError?: string;
}

export interface PromptEventPayload {
  message: string;
  defaultValue?: string;
}

export interface CommandEventPayload {
  name: string;
  args: string[];
}

export type EventEmitterState = "idle" | "busy" | "error" | "cancelled";

export type EventCallback<E extends Event = Event> = (event: E) => void | Promise<void>;

export interface EventSubscription {
  unsubscribe(): void;
}

export class EventEmitter {
  private listeners = new Map<EventType, Set<EventCallback>>();
  private state: EventEmitterState = "idle";
  private abortController: AbortController | null = null;

  getState(): EventEmitterState {
    return this.state;
  }

  setState(state: EventEmitterState): void {
    this.state = state;
  }

  on<T extends EventType>(type: T, callback: EventCallback<Event<unknown>>): EventSubscription {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(callback);

    return {
      unsubscribe: () => {
        const set = this.listeners.get(type);
        if (set) {
          set.delete(callback);
        }
      },
    };
  }

  once<T extends EventType>(type: T, callback: EventCallback<Event<unknown>>): EventSubscription {
    const wrapper: EventCallback<Event<unknown>> = (event) => {
      this.off(type, wrapper);
      return callback(event);
    };
    return this.on(type, wrapper);
  }

  off<T extends EventType>(type: T, callback: EventCallback<Event<unknown>>): void {
    const set = this.listeners.get(type);
    if (set) {
      set.delete(callback);
    }
  }

  async emit<T extends EventType>(type: T, payload: unknown): Promise<void> {
    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;

    const event: Event<unknown> = {
      type,
      payload,
      timestamp: Date.now(),
    };

    const handlers = [...set];
    for (const handler of handlers) {
      try {
        const result = handler(event);
        if (result instanceof Promise) {
          await result;
        }
      } catch {
        // suppress handler errors
      }
    }
  }

  emitSync<T extends EventType>(type: T, payload: unknown): void {
    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;

    const event: Event<unknown> = {
      type,
      payload,
      timestamp: Date.now(),
    };

    for (const handler of [...set]) {
      try {
        handler(event);
      } catch {
        // suppress handler errors
      }
    }
  }

  createAbortController(): AbortController {
    this.abortController = new AbortController();
    return this.abortController;
  }

  abort(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  getAbortSignal(): AbortSignal | null {
    return this.abortController?.signal ?? null;
  }

  clear(): void {
    this.listeners.clear();
    this.abortController = null;
    this.state = "idle";
  }
}

export function createEmitter(): EventEmitter {
  return new EventEmitter();
}