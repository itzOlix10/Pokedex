import { Component, input, output } from '@angular/core';
import { GameOption, RegionGroup } from './pokedex.model';

@Component({
  selector: 'app-region-selector',
  standalone: true,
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

          <div class="starter-row" aria-label="Pokémony startowe">
            @for (img of region.starters; track img) {
              <img [src]="img" alt="Starter Pokémon" />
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
        border: 1px solid rgba(170, 184, 203, 0.08);
        border-radius: 22px;
        background: #192d46;
        padding: 12px;
        display: flex;
        flex-direction: column;
        transition:
          transform 0.18s ease,
          border-color 0.18s ease,
          background 0.18s ease;
      }
      .region-card:hover {
        transform: translateY(-3px);
        border-color: rgba(141, 191, 255, 0.22);
        background: #1b314b;
      }
      .region-header {
        height: 66px;
        border-radius: 16px;
        background: #213a58;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        border-top: 3px solid var(--region-accent);
      }
      .region-header p {
        margin: 0 0 2px;
        color: #aab8cb;
        text-transform: uppercase;
        font-size: 9px;
        letter-spacing: 1px;
      }
      .region-header h3 {
        margin: 0;
        color: #edf4fc;
        font-size: 17px;
      }
      .region-number {
        width: 32px;
        height: 32px;
        border-radius: 10px;
        display: grid;
        place-items: center;
        background: rgba(13, 21, 37, 0.28);
        color: #8dbfff;
        font-size: 12px;
        font-weight: 900;
      }
      .starter-row {
        height: 82px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .starter-row img {
        width: 68px;
        height: 68px;
        object-fit: contain;
        image-rendering: pixelated;
        filter: drop-shadow(0 8px 8px rgba(0, 0, 0, 0.18));
        margin-inline: -5px;
        transition: transform 0.18s ease;
      }
      .region-card:hover .starter-row img:nth-child(2) {
        transform: translateY(-4px);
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
        border: 0;
        border-radius: 12px;
        background: #213a58;
        color: #edf4fc;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px 8px 12px;
        font-size: 12px;
        font-weight: 800;
        text-align: left;
        cursor: pointer;
        transition:
          background 0.15s ease,
          color 0.15s ease;
      }
      .game-button b {
        width: 24px;
        height: 24px;
        border-radius: 8px;
        display: grid;
        place-items: center;
        flex: 0 0 auto;
        background: #192d46;
        color: #8dbfff;
      }
      .game-button:hover {
        background: #8dbfff;
        color: #102039;
      }
      .game-button:hover b {
        background: #edf4fc;
        color: #102039;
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
    };
    return generations[regionName] ?? 1;
  }
}
