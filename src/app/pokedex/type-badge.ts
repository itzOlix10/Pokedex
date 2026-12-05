import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-type-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="type-pill" [class]="'t-' + type().toLowerCase()">{{ type() }}</span>`,
  styles: [
    `
      :host {
        display: inline-block;
      }
      .type-pill {
        display: inline-flex;
        align-items: center;
        min-height: 23px;
        padding: 3px 9px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.04);
        color: #cbd7e6;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.045em;
        text-transform: uppercase;
      }
      .t-fire {
        color: #ffb49c;
      }
      .t-water {
        color: #a3c8ff;
      }
      .t-grass {
        color: #9fe0b8;
      }
      .t-electric {
        color: #f2d878;
      }
      .t-psychic {
        color: #ffa7c4;
      }
      .t-ice {
        color: #a6e4ea;
      }
      .t-dragon {
        color: #beb9ff;
      }
      .t-dark {
        color: #c8ceda;
      }
      .t-fairy {
        color: #ffb4e2;
      }
      .t-fighting {
        color: #f0a49a;
      }
      .t-poison {
        color: #d6a9ea;
      }
      .t-ground {
        color: #e4c68d;
      }
      .t-flying {
        color: #c0c8f2;
      }
      .t-bug {
        color: #c9de92;
      }
      .t-rock {
        color: #ddd0a0;
      }
      .t-ghost {
        color: #c4b9f0;
      }
      .t-steel {
        color: #c8d4e2;
      }
      .t-normal {
        color: #d8dee8;
      }
    `,
  ],
})
export class TypeBadge {
  type = input<string>('');
}
