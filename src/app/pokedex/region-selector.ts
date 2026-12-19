import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { GameOption, RegionGroup } from './pokedex.model';
import { useFallbackSprite } from './pokemon-utils';

@Component({
  selector: 'app-region-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region-grid">
      @for (region of regions(); track region.name) {
        <article class="region-card">
          <header class="region-header" [style.--region-accent]="region.headerBg">
            <div>
              <p>Region</p>
              <h3>{{ region.name }}</h3>
            </div>
            <span class="region-number">{{ toRoman(generationFor(region.name)) }}</span>
          </header>

          <div class="starter-row" role="group" aria-label="Pokémony startowe">
            @for (img of region.starters; track img) {
              <img [src]="img" [alt]="'Pokémon startowy: ' + region.name" loading="lazy" decoding="async" (error)="onSpriteError($event)" />
            }
          </div>

          <div class="game-list">
            @for (game of region.games; track game.id) {
              <button type="button" class="game-button" (click)="gameSelected.emit(game)">
                <span>{{ game.label }}</span><b>→</b>
              </button>
            }
          </div>
        </article>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .region-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 12px;
      }
      .region-card {
        min-height: 230px;
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 16px;
        background: #171c24;
        padding: 12px;
        display: flex;
        flex-direction: column;
        transition:
          border-color 0.18s ease,
          background 0.18s ease;
      }
      .region-card:hover {
        border-color: rgba(255, 255, 255, 0.13);
        background: #1a2029;
      }
      .region-header {
        height: 70px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-left: 3px solid var(--region-accent);
        background: #1c222b;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 13px;
      }
      .region-header p {
        margin: 0 0 3px;
        color: #a9bccf;
        text-transform: uppercase;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 1.1px;
      }
      .region-header h3 {
        margin: 0;
        color: #f2f7fd;
        font-size: 18px;
        letter-spacing: -0.3px;
      }
      .region-number {
        min-width: 32px;
        height: 28px;
        padding: 0 8px;
        border-radius: 8px;
        display: grid;
        place-items: center;
        border: 1px solid rgba(255, 255, 255, 0.07);
        background: transparent;
        color: #9aa6b4;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.04em;
      }
      .starter-row {
        height: 86px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .starter-row img {
        width: 72px;
        height: 72px;
        object-fit: contain;
        image-rendering: pixelated;
        margin-inline: -4px;
        transition: transform 0.18s ease;
      }
      .game-list {
        margin-top: 0;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        gap: 6px;
        direction: ltr;
      }
      .game-button {
        min-height: 42px;
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 10px;
        background: transparent;
        color: #e8eef6;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 9px 8px 12px;
        font-size: 12px;
        font-weight: 700;
        text-align: left;
        cursor: pointer;
        transition:
          background 0.15s ease,
          border-color 0.15s ease,
          color 0.15s ease;
      }
      .game-button b {
        width: 24px;
        height: 24px;
        border-radius: 8px;
        display: grid;
        place-items: center;
        flex: 0 0 auto;
        background: transparent;
        color: #8dbfff;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .game-button:hover {
        border-color: rgba(255, 255, 255, 0.12);
        background: #232a34;
        color: #fff;
      }
      .game-button:hover b {
        background: #8dbfff;
        color: #10141a;
      }
      .game-button:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      @media (max-width: 1100px) {
        .region-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
      }
      @media (max-width: 760px) {
        .region-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 430px) {
        .region-grid {
          grid-template-columns: 1fr;
        }
        .region-card {
          min-height: 210px;
        }
      }
    `,
  ],
})
export class RegionSelector {
  regions = input<RegionGroup[]>([]);
  gameSelected = output<GameOption>();

  onSpriteError(event: Event): void {
    useFallbackSprite(event);
  }

  toRoman(value: number): string {
    const numerals: [number, string][] = [
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let result = '';
    let remaining = value;
    for (const [number, numeral] of numerals) {
      while (remaining >= number) {
        result += numeral;
        remaining -= number;
      }
    }
    return result;
  }

  generationFor(regionName: string): number {
    const generations: Record<string, number> = {
      Kanto: 1,
      Johto: 2,
      Hoenn: 3,
      Sinnoh: 4,
      Unova: 5,
      Kalos: 6,
      Alola: 7,
      Galar: 8,
      Hisui: 8,
      Paldea: 9,
      'Lumiose City': 9,
    };
    return generations[regionName] ?? 1;
  }
}
