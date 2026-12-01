import { Component, computed, signal } from '@angular/core';
import { ALL_POKEMON, REGIONS } from './pokedex.data';
import { GameOption } from './pokedex.model';
import { RegionSelector } from './region-selector';
import { SerebiiTable } from './serebii-table';

@Component({
  selector: 'app-pokedex-shell',
  standalone: true,
  imports: [RegionSelector, SerebiiTable],
  template: `
    @if (!selectedGame()) {
      <app-region-selector [regions]="regions" (gameSelected)="selectedGame.set($event)" />
    } @else {
      <app-serebii-table
        [game]="selectedGame()!"
        [pokemonList]="filteredPokemon()"
        (backToRegions)="selectedGame.set(null)"
      />
    }
  `,
})
export class PokedexShell {
  readonly regions = REGIONS;
  readonly selectedGame = signal<GameOption | null>(null);

  readonly filteredPokemon = computed(() => {
    const game = this.selectedGame();
    if (!game) return [];
    if (game.id === 'gold-silver' || game.id === 'hgss') {
      return ALL_POKEMON.filter((p) => Number(p.dex.replace('#', '')) >= 152 || p.dex === '#001');
    }
    return ALL_POKEMON;
  });
}
