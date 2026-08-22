import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

interface InlinePart {
  kind: 'text' | 'strong' | 'code';
  value: string;
}

interface Block {
  kind: 'h3' | 'p' | 'quote' | 'code' | 'ul';
  parts?: InlinePart[];
  code?: string;
  items?: InlinePart[][];
}

/** `**negrito**` e `codigo` entre crases viram marcação de verdade. */
function inline(text: string): InlinePart[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts
    .filter(Boolean)
    .map<InlinePart>((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return { kind: 'strong', value: part.slice(2, -2) };
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return { kind: 'code', value: part.slice(1, -1) };
      }
      return { kind: 'text', value: part };
    });
}

/**
 * Corpo de tópico e de resposta. O texto é guardado como uma string simples e
 * ganha estrutura aqui: título de seção, lista, citação e bloco de código.
 */
function parse(text: string): Block[] {
  const lines = text.split('\n');
  const nodes: Block[] = [];
  let list: string[] = [];
  let code: string[] | null = null;

  const flushList = () => {
    if (!list.length) return;
    nodes.push({ kind: 'ul', items: list.map((item) => inline(item)) });
    list = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (line.trim().startsWith('```')) {
      if (code) {
        nodes.push({ kind: 'code', code: code.join('\n') });
        code = null;
      } else {
        flushList();
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(raw);
      continue;
    }

    if (line.startsWith('- ')) {
      list.push(line.slice(2));
      continue;
    }
    flushList();

    if (!line.trim()) continue;

    if (line.startsWith('### ')) {
      nodes.push({ kind: 'h3', parts: inline(line.slice(4)) });
      continue;
    }
    if (line.startsWith('> ')) {
      nodes.push({ kind: 'quote', parts: inline(line.slice(2)) });
      continue;
    }
    nodes.push({ kind: 'p', parts: inline(line) });
  }

  flushList();
  return nodes;
}

@Component({
  selector: 'app-rich-body',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (clamp) {
      <p [class]="'text-sm text-muted ' + class">{{ clamped() }}</p>
    } @else {
      <div [class]="'min-w-0 break-words ' + class">
        @for (block of blocks(); track $index) {
          @switch (block.kind) {
            @case ('h3') {
              <h3 class="mt-5 mb-2 text-base font-semibold text-heading first:mt-0">
                @for (part of block.parts; track $index) {
                  <ng-container [ngTemplateOutlet]="inlineTpl" [ngTemplateOutletContext]="{ $implicit: part }" />
                }
              </h3>
            }
            @case ('quote') {
              <blockquote
                class="my-3 border-l-4 border-brand-200 pl-4 text-sm text-muted italic dark:border-brand-500/40"
              >
                @for (part of block.parts; track $index) {
                  <ng-container [ngTemplateOutlet]="inlineTpl" [ngTemplateOutletContext]="{ $implicit: part }" />
                }
              </blockquote>
            }
            @case ('code') {
              <pre class="my-3 overflow-x-auto rounded-lg bg-gray-900 p-4 text-xs leading-relaxed text-gray-100"><code>{{
                block.code
              }}</code></pre>
            }
            @case ('ul') {
              <ul class="my-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-body">
                @for (item of block.items; track $index) {
                  <li>
                    @for (part of item; track $index) {
                      <ng-container [ngTemplateOutlet]="inlineTpl" [ngTemplateOutletContext]="{ $implicit: part }" />
                    }
                  </li>
                }
              </ul>
            }
            @default {
              <p class="my-3 text-sm leading-relaxed text-body first:mt-0">
                @for (part of block.parts; track $index) {
                  <ng-container [ngTemplateOutlet]="inlineTpl" [ngTemplateOutletContext]="{ $implicit: part }" />
                }
              </p>
            }
          }
        }
      </div>
    }

    <ng-template #inlineTpl let-part>
      @switch (part.kind) {
        @case ('strong') {
          <strong class="font-semibold text-heading">{{ part.value }}</strong>
        }
        @case ('code') {
          <code
            class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[0.85em] text-brand-600 dark:bg-gray-800 dark:text-brand-400"
            >{{ part.value }}</code
          >
        }
        @default {
          {{ part.value }}
        }
      }
    </ng-template>
  `,
})
export class RichBodyComponent {
  @Input({ required: true }) set text(v: string) {
    this._text.set(v ?? '');
  }
  private _text = signal('');

  /** Corta o corpo em N caracteres e vira um parágrafo único. */
  @Input() set clamp(v: number | undefined) {
    this._clamp.set(v);
  }
  get clamp() {
    return this._clamp();
  }
  private _clamp = signal<number | undefined>(undefined);

  @Input() class = '';

  readonly blocks = computed(() => parse(this._text()));

  readonly clamped = computed(() => {
    const limit = this._clamp();
    if (!limit) return '';
    const flat = this._text().replace(/[#>`*-]/g, '').replace(/\s+/g, ' ').trim();
    return flat.length > limit ? `${flat.slice(0, limit).trimEnd()}…` : flat;
  });
}
