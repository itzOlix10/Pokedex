import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal } from '@angular/core';

export interface SelectOption {
  value: string;
  label: string;
  icon?: string;
}

@Component({
  selector: 'app-dropdown-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'dropdown-select' },
  template: `
    <button
      type="button"
      class="dropdown-trigger"
      role="combobox"
      [attr.aria-label]="ariaLabel() + ': ' + selectedLabel()"
      [attr.aria-expanded]="open()"
      aria-haspopup="listbox"
      [attr.aria-controls]="listboxId"
      [attr.aria-activedescendant]="open() ? activeOptionId() : null"
      (click)="toggle()"
      (keydown)="onKeydown($event)"
    >
      <span class="dropdown-value">
        @if (selectedIcon(); as icon) {
          <img class="dropdown-option-icon" [src]="icon" alt="" aria-hidden="true" />
        }
        {{ selectedLabel() }}
      </span>
      <span class="dropdown-caret" aria-hidden="true"></span>
    </button>
    @if (open()) {
      <ul class="dropdown-list" [attr.id]="listboxId" role="listbox" [attr.aria-label]="ariaLabel()" [class.opens-up]="dropUp()">
        @for (option of options(); track option.value; let index = $index) {
          <li
            role="option"
            [attr.id]="listboxId + '-opt-' + index"
            [attr.aria-selected]="option.value === value()"
            [class.is-selected]="option.value === value()"
            [class.is-active]="option.value === activeValue()"
            (mouseenter)="activeValue.set(option.value)"
            (click)="choose(option.value)"
          >
            @if (option.icon) {
              <img class="dropdown-option-icon" [src]="option.icon" alt="" aria-hidden="true" />
            }
            {{ option.label }}
          </li>
        }
      </ul>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        position: relative;
        min-width: 0;
      }
      .dropdown-trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        height: 36px;
        padding: 0 10px;
        border: 0;
        border-radius: 10px;
        background: #1c222b;
        color: #edf4fc;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        text-align: left;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .dropdown-trigger:hover {
        background: #232a34;
      }
      .dropdown-trigger:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .dropdown-value {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dropdown-option-icon {
        width: 16px;
        height: 16px;
        flex: 0 0 auto;
        border-radius: 50%;
      }
      .dropdown-caret {
        width: 7px;
        height: 7px;
        flex: 0 0 auto;
        border-right: 1.8px solid #8dbfff;
        border-bottom: 1.8px solid #8dbfff;
        transform: translateY(-2px) rotate(45deg);
        transition: transform 0.18s ease;
      }
      .dropdown-trigger[aria-expanded='true'] .dropdown-caret {
        transform: translateY(1px) rotate(225deg);
      }
      .dropdown-list {
        position: absolute;
        z-index: 80;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        margin: 0;
        padding: 6px;
        max-height: 280px;
        overflow-y: auto;
        list-style: none;
        border: 1px solid rgba(170, 184, 203, 0.16);
        border-radius: 12px;
        background: #1b212a;
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.5);
        scrollbar-width: thin;
      }
      .dropdown-list.opens-up {
        top: auto;
        bottom: calc(100% + 6px);
      }
      .dropdown-list li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        color: #cbd7e6;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .dropdown-list li.is-active {
        background: #232a34;
        color: #fff;
      }
      .dropdown-list li.is-selected {
        color: #8dbfff;
      }
      .dropdown-list li.is-selected.is-active {
        color: #fff;
      }
    `,
  ],
})
export class DropdownSelect {
  readonly options = input<SelectOption[]>([]);
  readonly value = input('');
  readonly ariaLabel = input('Wybierz opcję');
  readonly valueChange = output<string>();

  readonly open = signal(false);
  readonly activeValue = signal('');
  readonly dropUp = signal(false);
  readonly listboxId = `dropdown-listbox-${++nextDropdownId}`;
  readonly activeOptionId = computed(() => {
    const index = this.options().findIndex((option) => option.value === this.activeValue());
    return index >= 0 ? `${this.listboxId}-opt-${index}` : null;
  });
  readonly selectedLabel = computed(
    () => this.options().find((option) => option.value === this.value())?.label ?? this.value(),
  );
  readonly selectedIcon = computed(
    () => this.options().find((option) => option.value === this.value())?.icon ?? '',
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  show(): void {
    this.activeValue.set(this.value() || this.options()[0]?.value || '');
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.dropUp.set(innerHeight - rect.bottom < 260 && rect.top > 260);
    this.open.set(true);
    this.scrollActiveIntoView();
  }

  close(): void {
    this.open.set(false);
  }

  choose(value: string): void {
    if (value !== this.value()) this.valueChange.emit(value);
    this.close();
  }

  onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open()) this.show();
        else this.move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      case 'Home':
      case 'End':
        if (!this.open()) return;
        event.preventDefault();
        this.activeValue.set(
          event.key === 'Home' ? (this.options()[0]?.value ?? '') : (this.options().at(-1)?.value ?? ''),
        );
        this.scrollActiveIntoView();
        return;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.open()) this.choose(this.activeValue());
        else this.show();
        return;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.close();
        }
        return;
      case 'Tab':
        this.close();
        return;
    }
  }

  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointerDown(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  private move(step: number): void {
    const items = this.options();
    if (!items.length) return;
    const index = items.findIndex((option) => option.value === this.activeValue());
    const next = index < 0 ? 0 : (index + step + items.length) % items.length;
    this.activeValue.set(items[next].value);
    this.scrollActiveIntoView();
  }

  private scrollActiveIntoView(): void {
    setTimeout(() => {
      const active = this.host.nativeElement.querySelector<HTMLElement>('li.is-active');
      if (active && typeof active.scrollIntoView === 'function') {
        active.scrollIntoView({ block: 'nearest' });
      }
    }, 0);
  }
}

let nextDropdownId = 0;
