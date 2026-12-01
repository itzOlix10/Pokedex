import { Component, input } from '@angular/core';

@Component({
  selector: 'app-type-badge',
  standalone: true,
  template: `<span class="type-pill" [class]="'t-' + type().toLowerCase()">{{ type() }}</span>`,
  styles: [
    `
      :host {
        display: inline-block;
      }
      .type-pill {
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        padding: 4px 9px;
        border-radius: 999px;
        border: 1px solid rgba(237, 244, 252, 0.08);
        background: #213a58;
        color: #cbd7e6;
        font-size: 10px;
        font-weight: 850;
        text-transform: uppercase;
      }
      .t-fire {
        background: #49343d;
        color: #efb09d;
      }
      .t-water {
        background: #293e5e;
        color: #9fc2ef;
      }
      .t-grass {
        background: #2f4a45;
        color: #a0cdb5;
      }
      .t-electric {
        background: #4b4936;
        color: #ddd08b;
      }
      .t-psychic {
        background: #4a3546;
        color: #dea4b9;
      }
      .t-ice {
        background: #314958;
        color: #abd5de;
      }
      .t-dragon {
        background: #383b61;
        color: #b7b8e7;
      }
      .t-dark {
        background: #30333d;
        color: #c2c4cf;
      }
      .t-fairy {
        background: #50384a;
        color: #ddb2d1;
      }
      .t-fighting {
        background: #4a3938;
        color: #dda29a;
      }
      .t-poison {
        background: #44364c;
        color: #c6a2cf;
      }
      .t-ground {
        background: #4c4234;
        color: #d1bd94;
      }
      .t-flying {
        background: #35445a;
        color: #b2b9da;
      }
      .t-bug {
        background: #414936;
        color: #b5c58a;
      }
      .t-rock {
        background: #46483d;
        color: #d1c79a;
      }
      .t-ghost {
        background: #39384e;
        color: #bbb3d8;
      }
      .t-steel {
        background: #3d4650;
        color: #bac4cd;
      }
      .t-normal {
        background: #414754;
        color: #ccd1da;
      }
    `,
  ],
})
export class TypeBadge {
  type = input<string>('');
}
