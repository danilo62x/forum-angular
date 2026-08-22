import { Injectable, computed, effect, signal } from '@angular/core';

export interface Draft {
  body: string;
  /** Resposta a que este rascunho responde — null quando é primeiro nível. */
  parentId: number | null;
  at: string;
}

const EMPTY: Draft = { body: '', parentId: null, at: '' };

const STORAGE_KEY = 'fo-composer';

function load(): Record<number, Draft> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        state?: { drafts?: Record<number, Draft> };
        drafts?: Record<number, Draft>;
      };
      return parsed.state?.drafts ?? parsed.drafts ?? {};
    }
  } catch {}
  return {};
}

@Injectable({ providedIn: 'root' })
export class ComposerService {
  /** Um rascunho em aberto por tópico, guardado no navegador. */
  readonly drafts = signal<Record<number, Draft>>(load());

  /** Quantos tópicos têm rascunho com texto. */
  readonly draftCount = computed(
    () => Object.values(this.drafts()).filter((d) => d.body.trim()).length
  );

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: this.drafts() }));
      } catch {}
    });
  }

  draftOf(topicId: number): Draft {
    return this.drafts()[topicId] ?? EMPTY;
  }

  setBody(topicId: number, body: string) {
    const current = this.draftOf(topicId);
    this.drafts.update((all) => ({
      ...all,
      [topicId]: { ...current, body, at: new Date().toISOString() },
    }));
  }

  setParent(topicId: number, parentId: number | null) {
    const current = this.draftOf(topicId);
    this.drafts.update((all) => ({
      ...all,
      [topicId]: { ...current, parentId, at: new Date().toISOString() },
    }));
  }

  clearDraft(topicId: number) {
    this.drafts.update((all) => {
      const next = { ...all };
      delete next[topicId];
      return next;
    });
  }

  hasDraft(topicId: number): boolean {
    return Boolean(this.drafts()[topicId]?.body.trim());
  }
}
