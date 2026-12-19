import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, input, OnDestroy, output, signal, viewChild } from '@angular/core';
import { GameOption, PokemonEntry } from './pokedex.model';
import { DropdownSelect, SelectOption } from './dropdown-select';
import { formatResource, pokemonDisplayName, pokemonIdFromSprite, regionalFormRegion, shinySpriteUrl, spriteUrl, useFallbackSprite } from './pokemon-utils';
import { TypeBadge } from './type-badge';
import { isAvailableInVersion, versionFilterForGame } from './version-exclusives';

type MoveCategory = 'physical' | 'special' | 'status';
interface MoveDetails { type: string; category: MoveCategory; power: number | null; }
interface MoveDisplayEntry { name: string; level: number; url: string; type?: string; category?: MoveCategory; power?: number | null; }
interface ApiResource { name: string; url: string; }
interface EvolutionDetail {
  trigger?: ApiResource | null;
  version_group?: ApiResource | null;
  item?: ApiResource | null;
  held_item?: ApiResource | null;
  trade_species?: ApiResource | null;
  known_move?: ApiResource | null;
  known_move_type?: ApiResource | null;
  location?: ApiResource | null;
  required_pokemon_form?: ApiResource | null;
  evolved_pokemon_form?: ApiResource | null;
  min_level?: number | null;
  min_happiness?: number | null;
  min_beauty?: number | null;
  min_affection?: number | null;
  time_of_day?: string | null;
  gender?: number | null;
  turn_upside_down?: boolean;
  needs_overworld_rain?: boolean;
  near_special_rock?: boolean;
  needs_multiplayer?: boolean;
  party_species?: ApiResource | null;
  party_type?: ApiResource | null;
  region?: ApiResource | null;
  used_move?: ApiResource | null;
  min_steps?: number | null;
  min_move_count?: number | null;
  min_damage_taken?: number | null;
  relative_physical_stats?: number | null;
  condition_expression?: { expression: string } | null;
}
interface EvolutionChainLink {
  species: ApiResource;
  evolution_details: EvolutionDetail[];
  evolves_to: EvolutionChainLink[];
}
interface EvolutionPokemonApi {
  id: number;
  name: string;
  species: ApiResource;
  sprites: { front_default: string | null };
  types: { type: ApiResource }[];
  abilities: { ability: ApiResource; is_hidden: boolean }[];
  stats: { base_stat: number; effort: number; stat: ApiResource }[];
  forms: ApiResource[];
}
interface EvolutionCard {
  pokemon: PokemonEntry;
  name: string;
  formLabel: string;
  condition: string;
  isCurrent?: boolean;
}
interface EvolutionTreeNode extends EvolutionCard {
  children: EvolutionTreeNode[];
  megaForms: EvolutionCard[];
  gigantamaxForms: EvolutionCard[];
}
interface EvolutionEra { id: string; label: string; tree: EvolutionTreeNode; }
interface RegionalFormOption { name: string; label: string; }
interface SpeciesEvolutionInfo { chainUrl: string; generation: number; varieties: (ApiResource & { is_default?: boolean })[]; }
interface PokemonFormApi { name: string; form_name: string; is_mega: boolean; pokemon: ApiResource; trigger_conditions: { trigger: string; name: string }[]; }

const moveDetailsCache = new Map<string, Promise<MoveDetails>>();
const evolutionPokemonCache = new Map<string, Promise<EvolutionPokemonApi>>();
const evolutionChainCache = new Map<string, Promise<EvolutionChainLink>>();
const speciesChainCache = new Map<string, Promise<SpeciesEvolutionInfo>>();
const megaFormNamesCache = new Map<string, Promise<string[]>>();
const gigantamaxNamesCache = new Map<string, Promise<string[]>>();
const megaFormCache = new Map<string, Promise<PokemonFormApi>>();

function loadGigantamaxNames(): Promise<string[]> {
  const cacheKey = 'all-gigantamax';
  let names = gigantamaxNamesCache.get(cacheKey);
  if (!names) {
    names = fetch('https://pokeapi.co/api/v2/pokemon?limit=20000')
      .then(async (response) => {
        if (!response.ok) throw new Error('Gigantamax forms unavailable');
        const data: { results: { name: string }[] } = await response.json();
        return data.results.map(({ name }) => name).filter((name) => name.endsWith('-gmax'));
      })
      .catch((error: unknown) => {
        gigantamaxNamesCache.delete(cacheKey);
        throw error;
      });
    gigantamaxNamesCache.set(cacheKey, names);
  }
  return names;
}

function loadMegaFormNames(): Promise<string[]> {
  const cacheKey = 'all-mega-forms';
  let names = megaFormNamesCache.get(cacheKey);
  if (!names) {
    names = (async () => {
      const results: string[] = [];
      let next: string | null = 'https://pokeapi.co/api/v2/pokemon-form?limit=1000';
      while (next) {
        const response = await fetch(next);
        if (!response.ok) throw new Error('Pokémon forms unavailable');
        const page: { next: string | null; results: ApiResource[] } = await response.json();
        results.push(...page.results.map((form) => form.name));
        next = page.next;
      }
      return results.filter((name) => name.includes('-mega'));
    })().catch((error: unknown) => {
      megaFormNamesCache.delete(cacheKey);
      throw error;
    });
    megaFormNamesCache.set(cacheKey, names);
  }
  return names;
}

function loadMegaForm(name: string): Promise<PokemonFormApi> {
  let form = megaFormCache.get(name);
  if (!form) {
    form = fetch(`https://pokeapi.co/api/v2/pokemon-form/${encodeURIComponent(name)}`).then(async (response) => {
      if (!response.ok) throw new Error('Mega form unavailable');
      return response.json() as Promise<PokemonFormApi>;
    }).catch((error: unknown) => {
      megaFormCache.delete(name);
      throw error;
    });
    megaFormCache.set(name, form);
  }
  return form;
}

function loadEvolutionPokemon(name: string): Promise<EvolutionPokemonApi> {
  let pokemon = evolutionPokemonCache.get(name);
  if (!pokemon) {
    pokemon = (async () => {
      const direct = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name)}`);
      if (direct.ok) return (await direct.json()) as EvolutionPokemonApi;
      if (direct.status !== 400 && direct.status !== 404) throw new Error('Evolution Pokémon unavailable');
      // Species such as basculin or burmy have no /pokemon/{species} entry; use their default variety.
      const speciesResponse = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${encodeURIComponent(name)}`);
      if (!speciesResponse.ok) throw new Error('Evolution Pokémon unavailable');
      const species: { varieties?: { pokemon: ApiResource; is_default: boolean }[] } = await speciesResponse.json();
      const variety = species.varieties?.find((item) => item.is_default) ?? species.varieties?.[0];
      if (!variety) throw new Error('Evolution Pokémon unavailable');
      const fallback = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(variety.pokemon.name)}`);
      if (!fallback.ok) throw new Error('Evolution Pokémon unavailable');
      return (await fallback.json()) as EvolutionPokemonApi;
    })().catch((error: unknown) => {
      evolutionPokemonCache.delete(name);
      throw error;
    });
    evolutionPokemonCache.set(name, pokemon);
  }
  return pokemon;
}

function loadEvolutionChain(url: string): Promise<EvolutionChainLink> {
  let chain = evolutionChainCache.get(url);
  if (!chain) {
    chain = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error('Evolution chain unavailable');
      const data: { chain: EvolutionChainLink } = await response.json();
      return data.chain;
    }).catch((error: unknown) => {
      evolutionChainCache.delete(url);
      throw error;
    });
    evolutionChainCache.set(url, chain);
  }
  return chain;
}

function loadSpeciesChain(url: string): Promise<SpeciesEvolutionInfo> {
  let chain = speciesChainCache.get(url);
  if (!chain) {
    chain = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error('Pokémon species unavailable');
      const data: { evolution_chain: ApiResource; generation: ApiResource; varieties: { pokemon: ApiResource; is_default: boolean }[] } = await response.json();
      const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'];
      const generation = roman.indexOf(data.generation.name.replace('generation-', '')) + 1;
      return {
        chainUrl: data.evolution_chain.url,
        generation: Math.max(generation, 1),
        varieties: data.varieties.map(({ pokemon, is_default }) => ({ ...pokemon, is_default })),
      };
    }).catch((error: unknown) => {
      speciesChainCache.delete(url);
      throw error;
    });
    speciesChainCache.set(url, chain);
  }
  return chain;
}

/** Version group names match PokeAPI `/version-group` names, including DLC groups. */
const versionGroupSequence = [
  'red-blue', 'yellow', 'gold-silver', 'crystal', 'ruby-sapphire', 'emerald', 'firered-leafgreen',
  'diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2', 'x-y',
  'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee',
  'sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'brilliant-diamond-shining-pearl',
  'legends-arceus', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension',
];

/** One source of truth for the generation that each game version group belongs to. */
const GENERATION_BY_VERSION_GROUP: Record<string, number> = {
  'red-blue': 1, yellow: 1, 'red-green-japan': 1, 'blue-japan': 1, 'gold-silver': 2, crystal: 2,
  'ruby-sapphire': 3, emerald: 3, 'firered-leafgreen': 3, colosseum: 3, xd: 3,
  'diamond-pearl': 4, platinum: 4, 'heartgold-soulsilver': 4,
  'black-white': 5, 'black-2-white-2': 5, 'x-y': 6, 'omega-ruby-alpha-sapphire': 6,
  'sun-moon': 7, 'ultra-sun-ultra-moon': 7, 'lets-go-pikachu-lets-go-eevee': 7,
  'sword-shield': 8, 'the-isle-of-armor': 8, 'the-crown-tundra': 8,
  'brilliant-diamond-shining-pearl': 8, 'legends-arceus': 8,
  'scarlet-violet': 9, 'the-teal-mask': 9, 'the-indigo-disk': 9, 'legends-za': 9, 'mega-dimension': 9, champions: 9,
};

const VERSION_GROUPS: Record<string, string> = {
  'red-blue': 'red-blue', yellow: 'yellow', frlg: 'firered-leafgreen', 'lets-go': 'lets-go-pikachu-lets-go-eevee',
  'gold-silver': 'gold-silver', crystal: 'crystal', hgss: 'heartgold-soulsilver', 'ruby-sapphire': 'ruby-sapphire', emerald: 'emerald',
  'omega-ruby-alpha-sapphire': 'omega-ruby-alpha-sapphire', 'diamond-pearl': 'diamond-pearl', platinum: 'platinum',
  'brilliant-diamond-shining-pearl': 'brilliant-diamond-shining-pearl', 'black-white': 'black-white', 'black-2-white-2': 'black-2-white-2',
  'x-y-central': 'x-y', 'x-y-coastal': 'x-y', 'x-y-mountain': 'x-y', 'sun-moon': 'sun-moon',
  'ultra-sun-ultra-moon': 'ultra-sun-ultra-moon', 'sword-shield': 'sword-shield', 'isle-of-armor': 'sword-shield',
  'crown-tundra': 'sword-shield', 'legends-arceus': 'legends-arceus', 'scarlet-violet': 'scarlet-violet',
  'teal-mask': 'scarlet-violet', 'indigo-disk': 'scarlet-violet', 'legends-z-a': 'legends-za',
  'mega-evolution': 'mega-dimension',
};

const DLC_VERSION_GROUPS: Record<string, string> = {
  'isle-of-armor': 'the-isle-of-armor',
  'crown-tundra': 'the-crown-tundra',
  'teal-mask': 'the-teal-mask',
  'indigo-disk': 'the-indigo-disk',
};

const VERSION_GROUP_TO_GAME: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const [game, group] of Object.entries({ ...VERSION_GROUPS, ...DLC_VERSION_GROUPS })) {
    if (!(group in map)) map[group] = game;
  }
  return map;
})();

const VERSION_GROUP_LABELS: Record<string, string> = {
  'red-blue': 'Red & Blue', yellow: 'Yellow', 'gold-silver': 'Gold & Silver', crystal: 'Crystal',
  'ruby-sapphire': 'Ruby & Sapphire', emerald: 'Emerald', 'firered-leafgreen': 'FireRed & LeafGreen',
  'diamond-pearl': 'Diamond & Pearl', platinum: 'Platinum', 'heartgold-soulsilver': 'HeartGold & SoulSilver',
  'black-white': 'Black & White', 'black-2-white-2': 'Black 2 & White 2', 'x-y': 'X & Y',
  'omega-ruby-alpha-sapphire': 'Omega Ruby & Alpha Sapphire', 'sun-moon': 'Sun & Moon',
  'ultra-sun-ultra-moon': 'Ultra Sun & Ultra Moon', 'lets-go-pikachu-lets-go-eevee': "Let's Go, Pikachu! & Let's Go, Eevee!",
  'sword-shield': 'Sword & Shield', 'brilliant-diamond-shining-pearl': 'Brilliant Diamond & Shining Pearl',
  'legends-arceus': 'Legends: Arceus', 'scarlet-violet': 'Scarlet & Violet',
  'the-isle-of-armor': 'The Isle of Armor', 'the-crown-tundra': 'The Crown Tundra',
  'the-teal-mask': 'The Teal Mask', 'the-indigo-disk': 'The Indigo Disk',
  'legends-za': 'Legends: Z-A', 'mega-dimension': 'Mega Evolution',
};

const REGIONAL_FORM_GAMES: Record<string, string[]> = {
  alola: ['lets-go-pikachu-lets-go-eevee', 'sun-moon', 'ultra-sun-ultra-moon', 'sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension'],
  galar: ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension'],
  hisui: ['legends-arceus', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension'],
  paldea: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension'],
};

const REGIONAL_FORM_GENERATION: Record<string, number> = { alola: 7, galar: 8, hisui: 8, paldea: 9 };

const EV_STAT_LABELS: Record<string, string> = {
  hp: 'HP', attack: 'Atk', defense: 'Def',
  'special-attack': 'SpA', 'special-defense': 'SpD', speed: 'Spe',
  Atak: 'Atk', Obrona: 'Def', 'Atak spec.': 'SpA', 'Obrona spec.': 'SpD', 'Szybkość': 'Spe',
};

const TIME_OF_DAY_LABELS: Record<string, string> = { day: 'Dzień', night: 'Noc', dusk: 'Zmierzch', 'full-moon': 'Pełnia' };

const MOVE_CATEGORY_LABELS: Record<MoveCategory, string> = { physical: 'Physical', special: 'Special', status: 'Status' };

interface PokemonMovesApi {
  moves: {
    move: { name: string; url: string };
    version_group_details: {
      level_learned_at: number;
      move_learn_method: { name: string };
      version_group: { name: string };
    }[];
  }[];
}

const pokemonMovesCache = new Map<string, Promise<PokemonMovesApi>>();

/** Move lists are shared by the paid and the era based views, so fetch them once per Pokémon. */
function loadPokemonMoves(id: string): Promise<PokemonMovesApi> {
  let data = pokemonMovesCache.get(id);
  if (!data) {
    data = fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(id)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('Pokémon data unavailable');
        return (await response.json()) as PokemonMovesApi;
      })
      .catch((error: unknown) => {
        pokemonMovesCache.delete(id);
        throw error;
      });
    pokemonMovesCache.set(id, data);
  }
  return data;
}

function loadMoveDetails(url: string): Promise<MoveDetails> {
  let details = moveDetailsCache.get(url);
  if (!details) {
    details = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error('Move data unavailable');
      const data: { type: { name: string }; damage_class: { name: MoveCategory }; power: number | null } = await response.json();
      return { type: data.type.name, category: data.damage_class.name, power: data.power };
    }).catch((error: unknown) => {
      moveDetailsCache.delete(url);
      throw error;
    });
    moveDetailsCache.set(url, details);
  }
  return details;
}

@Component({
  selector: 'app-serebii-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TypeBadge, NgTemplateOutlet, DropdownSelect],
  host: { '(document:keydown)': 'onDocumentKeydown($event)' },
  template: `
    <div class="pokemon-view">
      @if (!detailsOnly()) {
      <header class="pokemon-header">
        <button type="button" class="back-button" (click)="backToRegions.emit()" aria-label="Wróć">
          <span>←</span>
        </button>
        <div class="title-block">
          <p>Pokédex</p>
          <h1>{{ game().label }}</h1>
        </div>
        <div class="header-filters">
          <div class="filter-box header-filter">
            <span>Typ</span>
            <app-dropdown-select
              [options]="typeOptions()"
              [value]="selectedType()"
              ariaLabel="Filtr typu"
              (valueChange)="selectedType.set($event)"
            />
          </div>
          @if (versionOptions().length > 1) {
            <div class="filter-box header-filter version-filter">
              <span>Wersja</span>
              <app-dropdown-select
                [options]="versionOptions()"
                [value]="selectedVersion()"
                ariaLabel="Filtr wersji"
                (valueChange)="selectedVersion.set($event)"
              />
            </div>
          }
        </div>
      </header>

      <section class="filter-bar" role="search" aria-label="Wyszukiwarka">
        <div class="search-box">
          <span class="search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          </span
          ><input
            #searchInput
            type="search"
            aria-label="Szukaj według nazwy lub numeru"
            placeholder="Szukaj według nazwy lub numeru"
            [value]="search()"
            (input)="search.set($any($event.target).value)"
          />
          @if (search()) {
            <button
              type="button"
              class="search-clear"
              title="Wyczyść"
              aria-label="Wyczyść wyszukiwanie"
              (click)="clearSearch(searchInput)"
            >×</button>
          }
        </div>
      </section>
      @if (!detailsOnly()) {
        <h2 class="sr-only">Lista Pokémonów</h2>
        <p class="sr-only" role="status" aria-live="polite">Liczba wyników: {{ filteredPokemon().length }}</p>
      }

      <section class="pokemon-grid" aria-label="Lista Pokémonów">
        @for (pokemon of filteredPokemon(); track pokemon.sprite; let index = $index) {
          @let favorite = isFavorite(pokemon);
          <article class="pokemon-card">
            <button
              type="button"
              class="card-open"
              (click)="openDetails(pokemon)"
              [attr.aria-label]="'Otwórz szczegóły: ' + pokemon.name"
            ></button>
            <div class="card-top">
              <span class="dex-number">{{ pokemon.dex }}</span><button
                type="button"
                class="favorite-button"
                [attr.aria-label]="(favorite ? 'Usuń z ulubionych: ' : 'Dodaj do ulubionych: ') + pokemon.name"
                [attr.aria-pressed]="favorite"
                [class.is-favorite]="favorite"
                (click)="favoriteToggled.emit(pokemonId(pokemon))"
              >
                {{ favorite ? '♥' : '♡' }}
              </button>
            </div>
            <div class="pokemon-art">
              <span class="art-glow"></span><img [src]="pokemon.sprite" [alt]="pokemon.name" [attr.loading]="index < 6 ? 'eager' : 'lazy'" [attr.fetchpriority]="index === 0 ? 'high' : null" decoding="async" (error)="onSpriteError($event)" />
            </div>
            <div class="pokemon-info">
              <h3>{{ pokemon.name }}</h3>
              <div class="type-row">
                @for (type of pokemon.types; track type) {
                  <app-type-badge [type]="type" />
                }
              </div>
            </div>
            <div class="ev-yield-inline" role="group" aria-label="EV za pokonanie">
              @for (entry of pokemon.evYield ?? []; track entry.stat) {
                <span class="ev-yield-value">+{{ entry.amount }} {{ evStatLabel(entry.stat) }}</span>
              }
            </div>
            <div class="card-data">
              <div class="quick-stats">
                <div><span>HP</span><strong>{{ pokemon.hp }}</strong></div>
                <div><span>ATK</span><strong>{{ pokemon.atk }}</strong></div>
                <div><span>DEF</span><strong>{{ pokemon.def }}</strong></div>
                <div><span>SpA</span><strong>{{ pokemon.spAtk }}</strong></div>
                <div><span>SpD</span><strong>{{ pokemon.spDef }}</strong></div>
                <div><span>SPD</span><strong>{{ pokemon.spd }}</strong></div>
              </div>
            </div>
          </article>
        } @empty {
          <div class="empty-state">
            <span class="empty-icon" aria-hidden="true">
              @if (game().id === 'recent') {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
              } @else if (game().id === 'favorites') {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.2s-7.2-4.5-7.2-9.3A4.2 4.2 0 0 1 12 8.3a4.2 4.2 0 0 1 7.2 2.6c0 4.8-7.2 9.3-7.2 9.3z" /></svg>
              } @else {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
              }
            </span>
            @if (!pokemonList().length && game().id === 'recent') {
              <h3>Historia jest pusta</h3>
              <p>Otwórz szczegóły Pokémona, aby dodać go do historii.</p>
            } @else if (!pokemonList().length && game().id === 'favorites') {
              <h3>Nie masz jeszcze ulubionych</h3>
              <p>Dodaj Pokémona do ulubionych, klikając serce na jego karcie.</p>
            } @else {
              <h3>Nie znaleziono Pokémonów</h3>
              <p>{{ versionOptions().length > 1 ? 'Zmień nazwę, typ lub wersję w filtrach.' : 'Zmień nazwę lub typ w filtrach.' }}</p>
            }
          </div>
        }
      </section>
      }

      @if (selectedPokemon(); as pokemon) {
        <div class="detail-backdrop" (click)="detailsOnly() ? backToRegions.emit() : closeDetails()"></div>
        <aside #detailPanel class="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detailTitle" tabindex="-1">
          <button #detailClose type="button" class="detail-close" (click)="detailsOnly() ? backToRegions.emit() : closeDetails()" [attr.aria-label]="detailsOnly() ? 'Wróć na stronę Start' : 'Zamknij szczegóły'">{{ detailsOnly() ? '←' : '×' }}</button>
          <div class="detail-hero">
            <span class="detail-dex">{{ pokemon.dex }}</span><img
              [src]="detailSprite(pokemon)"
              [alt]="showShiny() ? 'Shiny ' + pokemon.name : pokemon.name"
              decoding="async"
              (error)="onDetailSpriteError($event)"
            />
            <button type="button" class="shiny-toggle" [class.active]="showShiny()" [attr.aria-label]="showShiny() ? 'Pokaż zwykłego Pokémona' : 'Pokaż shiny Pokémona'" [attr.aria-pressed]="showShiny()" [title]="showShiny() ? 'Pokaż zwykłą wersję' : 'Pokaż wersję shiny'" (click)="showShiny.update((value) => !value)">
              <span aria-hidden="true">✨</span>
            </button>
          </div>
          @if (regionalFormOptions().length > 1) {
            <div class="regional-form-switcher" role="group" aria-label="Wybierz formę Pokémona">
              @for (form of regionalFormOptions(); track form.name) {
                <button type="button" [class.active]="selectedRegionalForm() === form.name" [attr.aria-pressed]="selectedRegionalForm() === form.name" (click)="selectRegionalForm(form.name)">
                  {{ form.label }}
                </button>
              }
            </div>
          }
          <div class="detail-title">
            <p>Pokémon</p>
            <h2 id="detailTitle">{{ pokemon.name }}</h2>
            <div class="type-row">
              @for (type of pokemon.types; track type) {
                <app-type-badge [type]="type" [size]="26" />
              }
            </div>
          </div>
          <section class="detail-section detail-stats">
            <h3>Statystyki bazowe</h3>
            <div class="stat-grid">
              <div class="stat-cell">
                <span class="stat-label">HP</span>
                <strong class="stat-value">{{ pokemon.hp }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.hp)"></i></span>
              </div>
              <div class="stat-cell">
                <span class="stat-label">Atak</span>
                <strong class="stat-value">{{ pokemon.atk }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.atk)"></i></span>
              </div>
              <div class="stat-cell">
                <span class="stat-label">Obrona</span>
                <strong class="stat-value">{{ pokemon.def }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.def)"></i></span>
              </div>
              <div class="stat-cell">
                <span class="stat-label">Sp. Atak</span>
                <strong class="stat-value">{{ pokemon.spAtk }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.spAtk)"></i></span>
              </div>
              <div class="stat-cell">
                <span class="stat-label">Sp. Obrona</span>
                <strong class="stat-value">{{ pokemon.spDef }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.spDef)"></i></span>
              </div>
              <div class="stat-cell">
                <span class="stat-label">Szybkość</span>
                <strong class="stat-value">{{ pokemon.spd }}</strong>
                <span class="stat-bar"><i [style.width.%]="statPercent(pokemon.spd)"></i></span>
              </div>
            </div>
          </section>
          <section class="detail-section">
            <h3>Umiejętności</h3>
            <div class="ability-list">
              @for (ability of pokemon.abilities; track ability) {
                <span>{{ ability }}</span>
              }
            </div>
          </section>
          @if (requiresGameChoice() && (evolutionEras().length || moveEras().length)) {
            <section class="detail-section shared-era-section">
              <div class="evolution-era-picker">
                <span>Zakres generacji</span>
                <app-dropdown-select
                  [options]="eraOptions()"
                  [value]="sharedEraValue()"
                  ariaLabel="Zakres generacji"
                  (valueChange)="selectSharedEra($event)"
                />
              </div>
            </section>
          }
          <section class="detail-section evolution-section">
            <h3>Ewolucja</h3>
            @if (evolutionLoading()) {
              <p>Wczytywanie całej linii ewolucji…</p>
            } @else if (evolutionError()) {
              <p>Nie udało się wczytać ewolucji.</p>
            } @else {
              @if (!requiresGameChoice()) {
                <p class="evolution-game-label">{{ game().label }}</p>
              }
              @if (evolutionRoot(); as root) {
              <div class="evolution-tree">
                <ng-container [ngTemplateOutlet]="evolutionNode" [ngTemplateOutletContext]="{ $implicit: root }" />
              </div>
              @if (!root.children.length && !root.megaForms.length && !root.gigantamaxForms.length) {
                <p class="evolution-empty">Ten Pokémon nie ma dalszych ewolucji.</p>
              }
              } @else if (!evolutionLoading()) {
                <p>Nie znaleziono linii ewolucji.</p>
              }
            }
            <ng-template #evolutionNode let-node>
              <div class="evolution-tree-node" [class.is-current]="node.isCurrent">
                <button type="button" class="evolution-card" (click)="openEvolution(node)" [attr.aria-label]="evolutionCardLabel('Otwórz szczegóły: ', node)">
                  <img [src]="node.pokemon.sprite" [alt]="node.name" loading="lazy" (error)="onSpriteError($event)" />
                  <span class="evolution-info">
                    <strong>{{ node.name }}</strong>
                    @if (node.formLabel) { <small class="evolution-form">{{ node.formLabel }}</small> }
                    @if (node.isCurrent) { <small class="current-form-label">Wybrany Pokémon</small> }
                    @if (node.condition) { <small>{{ node.condition }}</small> }
                  </span>
                  @if (node.isCurrent) { <span class="current-dot" aria-hidden="true"></span> }
                </button>
                @if (node.megaForms.length) {
                  <div class="mega-evolutions">
                    <p>Mega Ewolucje</p>
                    <div class="evolution-list mega-list">
                      @for (mega of node.megaForms; track mega.pokemon.sprite) {
                        <button type="button" class="evolution-card mega-card" [class.is-current]="mega.isCurrent" (click)="openEvolution(mega)" [attr.aria-label]="evolutionCardLabel('Otwórz szczegóły Mega Ewolucji: ', mega)">
                            <img [src]="mega.pokemon.sprite" [alt]="mega.name" loading="lazy" (error)="onSpriteError($event)" />
                            <span class="evolution-info">
                              <strong>{{ mega.name }}</strong>
                              <small class="mega-badge">MEGA</small>
                              @if (mega.formLabel) { <small>{{ mega.formLabel }}</small> }
                              @if (mega.condition) { <small>{{ mega.condition }}</small> }
                            </span>
                        </button>
                      }
                    </div>
                  </div>
                }
                @if (node.gigantamaxForms.length) {
                  <div class="mega-evolutions gigantamax-evolutions">
                    <p>Gigantamax</p>
                    <div class="evolution-list mega-list">
                      @for (gigantamax of node.gigantamaxForms; track gigantamax.pokemon.sprite) {
                        <button type="button" class="evolution-card gigantamax-card" [class.is-current]="gigantamax.isCurrent" (click)="openEvolution(gigantamax)" [attr.aria-label]="evolutionCardLabel('Otwórz szczegóły formy Gigantamax: ', gigantamax)">
                          <img [src]="gigantamax.pokemon.sprite" [alt]="gigantamax.name + ' Gigantamax'" loading="lazy" (error)="onSpriteError($event)" />
                          <span class="evolution-info">
                            <strong>{{ gigantamax.name }}</strong>
                            <small class="gigantamax-badge">GIGANTAMAX</small>
                            @if (gigantamax.formLabel) { <small>{{ gigantamax.formLabel }}</small> }
                          </span>
                        </button>
                      }
                    </div>
                  </div>
                }
                @if (node.children.length) {
                  <div class="evolution-children">
                    @for (child of node.children; track child.pokemon.sprite + child.condition) {
                      <div class="evolution-branch">
                        <ng-container [ngTemplateOutlet]="evolutionNode" [ngTemplateOutletContext]="{ $implicit: child }" />
                      </div>
                    }
                  </div>
                }
              </div>
            </ng-template>
          </section>
          <section class="detail-section moves-section">
            <h3>Ataki i poziomy</h3>
            @if (requiresGameChoice()) {
              @if (!moveEras().length && !movesLoading() && !movesError()) {
                <p>Brak danych o atakach uczonych przez poziom.</p>
              }
            } @else {
              <p class="moves-game-label">{{ game().label }}</p>
            }
            @if (movesLoading()) {
              <p>Wczytywanie ataków…</p>
            } @else if (movesError()) {
              <p>Nie udało się wczytać ataków. Spróbuj ponownie później.</p>
            } @else if (moves().length) {
              <div class="moves-list" role="region" tabindex="0" aria-label="Lista ataków">
                @for (move of moves(); track move.name) {
                  <div class="move-row">
                    <span class="move-type">@if (move.type) { <app-type-badge [type]="move.type" [size]="16" /> }</span>
                    <span class="move-category-slot">
                      @if (move.category; as category) {
                        <span class="move-category-icon" role="img" [attr.aria-label]="moveCategoryLabel(category)">
                          @if (category === 'physical') {
                            <svg viewBox="0 0 32 32" aria-hidden="true"><polygon points="16,1 19,9 25,4 24,12 32,11 27,17 32,22 24,22 25,30 18,25 14,32 12,24 4,28 7,20 0,17 8,13 3,7 12,8" fill="currentColor" /></svg>
                          } @else if (category === 'special') {
                            <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="16" cy="16" r="3" fill="currentColor"/></svg>
                          } @else {
                            <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M16 3c-7 0-7 13 0 13s7 13 0 13" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="16" cy="9" r="2" fill="currentColor"/><circle cx="16" cy="23" r="2" fill="currentColor"/></svg>
                          }
                        </span>
                      }
                    </span>
                    <span class="move-name">{{ move.name }}</span>
                    <span class="move-power" [attr.aria-label]="'Siła: ' + (move.power ?? 'brak')" [attr.title]="'Siła ataku: ' + (move.power ?? 'brak')">{{ move.power ?? '—' }}</span>
                    <strong>{{ move.level ? 'Poz. ' + move.level : 'Od początku' }}</strong>
                  </div>
                }
              </div>
            } @else {
              <p>Brak ataków uczonych przez poziom w tej grze.</p>
            }
          </section>
        </aside>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .pokemon-view {
        min-height: calc(100vh - 56px);
        position: relative;
      }
      .pokemon-header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 20px;
      }
      .back-button {
        width: 46px;
        height: 46px;
        border: 1px solid rgba(170, 184, 203, 0.12);
        border-radius: 12px;
        background: #171c24;
        color: #8dbfff;
        font-size: 22px;
        cursor: pointer;
        transition:
          border-color 0.16s ease,
          color 0.16s ease;
      }
      .back-button:hover {
        border-color: rgba(141, 191, 255, 0.45);
        color: #edf4fc;
      }
      .back-button:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .back-button span {
        display: block;
      }
      .title-block p {
        margin: 0;
        color: #8dbfff;
        text-transform: uppercase;
        font-size: 10px;
        font-weight: 850;
        letter-spacing: 1.2px;
      }
      .title-block h1 {
        margin: 4px 0 0;
        font-size: 34px;
        line-height: 1.1;
        letter-spacing: -0.9px;
      }
      .header-filters {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .header-filters .header-filter {
        margin-left: 0;
        width: 170px;
        height: 52px;
        padding: 0 12px;
        gap: 8px;
      }
      .filter-bar {
        display: grid;
        grid-template-columns: 1fr;
        gap: 10px;
        margin-bottom: 16px;
      }
      .search-box,
      .filter-box {
        height: 52px;
        border: 1px solid rgba(170, 184, 203, 0.08);
        border-radius: 12px;
        background: #171c24;
        display: flex;
        align-items: center;
      }
      .search-box {
        padding: 0 15px;
        gap: 10px;
      }
      .search-box span {
        color: #8dbfff;
        font-size: 20px;
      }
      .search-icon {
        display: grid;
        place-items: center;
        flex: 0 0 auto;
      }
      .search-icon svg {
        width: 18px;
        height: 18px;
      }
      .search-box input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #edf4fc;
        font-size: 13px;
      }
      .search-box input::placeholder {
        color: #7d8ca1;
      }
      .search-box input::-webkit-search-cancel-button {
        -webkit-appearance: none;
        appearance: none;
      }
      .search-clear {
        flex: 0 0 auto;
        width: 24px;
        height: 24px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: rgba(170, 184, 203, 0.12);
        color: #aab8cb;
        font-size: 15px;
        line-height: 1;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .search-clear:hover {
        background: rgba(170, 184, 203, 0.22);
        color: #edf4fc;
      }
      .search-clear:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .search-box:focus-within,
      .filter-box:focus-within {
        border-color: rgba(141, 191, 255, 0.42);
        box-shadow: 0 0 0 3px rgba(141, 191, 255, 0.1);
      }
      .filter-box {
        padding: 0 12px;
        gap: 8px;
      }
      .filter-box > span {
        color: #aab8cb;
        font-size: 11px;
      }
      .filter-box app-dropdown-select {
        flex: 1;
        min-width: 0;
      }
      .pokemon-grid {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .pokemon-card {
        position: relative;
        min-width: 0;
        min-height: 0;
        content-visibility: auto;
        contain-intrinsic-size: auto 87px;
        border: 1px solid rgba(170, 184, 203, 0.07);
        border-radius: 14px;
        background: #171c24;
        padding: 8px 14px;
        display: grid;
        grid-template-columns: 44px 62px minmax(150px, 210px) auto minmax(300px, 1fr);
        align-items: center;
        gap: 0 10px;
        cursor: pointer;
        overflow: hidden;
        transition:
          border-color 0.16s ease,
          background 0.16s ease;
      }
      .pokemon-card:hover {
        border-color: rgba(141, 191, 255, 0.32);
        background: #1b212a;
      }
      .pokemon-card:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .card-open {
        position: absolute;
        inset: 0;
        z-index: 1;
        padding: 0;
        border: 0;
        border-radius: inherit;
        background: transparent;
        cursor: pointer;
      }
      .card-open:focus-visible {
        outline: none;
      }
      .pokemon-card:has(.card-open:focus-visible) {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .card-top {
        grid-column: 1;
        height: 62px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        gap: 3px;
      }
      .dex-number {
        color: #7fa6d6;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.03em;
        font-variant-numeric: tabular-nums;
      }
      .favorite-button {
        position: relative;
        z-index: 2;
        width: 26px;
        height: 26px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: #7d8794;
        font-size: 13px;
        line-height: 1;
        cursor: pointer;
        transition:
          color 0.16s ease,
          background 0.16s ease;
      }
      .favorite-button:hover {
        color: #ff8b9d;
      }
      .favorite-button:focus-visible {
        outline: 2px solid #8dbfff;
        outline-offset: 2px;
      }
      .favorite-button.is-favorite {
        color: #ff7188;
      }
      .pokemon-art {
        grid-column: 2;
        height: 60px;
        position: relative;
        display: grid;
        place-items: center;
      }
      .pokemon-art img {
        width: 58px;
        height: 58px;
        object-fit: contain;
        image-rendering: pixelated;
        position: relative;
        z-index: 2;
      }
      .art-glow {
        display: none;
      }
      .pokemon-info {
        grid-column: 3;
      }
      .pokemon-info h3 {
        margin: 0 0 7px;
        font-size: 17px;
        font-weight: 800;
        letter-spacing: -0.2px;
      }
      .type-row {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .ev-yield-inline { grid-column: 4; align-self: center; justify-self: start; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
      .ev-yield-value { width: fit-content; max-width: 100%; padding: 3px 8px; border: 1px solid rgba(126,214,183,.2); border-radius: 999px; background: transparent; color: #b6e3d0; font-size: 10px; font-weight: 800; white-space: nowrap; }
      .quick-stats {
        display: grid;
        grid-template-columns: repeat(6, minmax(44px, 1fr));
        gap: 5px;
        margin: 0;
      }
      .quick-stats div {
        height: 46px;
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 10px;
        background: #1c222b;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }
      .quick-stats span {
        color: #8b9aaf;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.06em;
      }
      .quick-stats strong {
        margin-top: 2px;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
      }
      .card-data { grid-column: 5; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
      .empty-state {
        grid-column: 1/-1;
        min-height: 300px;
        border: 1px solid rgba(170, 184, 203, 0.08);
        border-radius: 16px;
        background: #171c24;
        display: grid;
        place-content: center;
        text-align: center;
      }
      .empty-state span {
        font-size: 40px;
        color: #8dbfff;
      }
      .empty-state .empty-icon {
        display: grid;
        place-items: center;
      }
      .empty-state .empty-icon svg {
        width: 34px;
        height: 34px;
      }
      .empty-state h3 {
        margin: 10px 0 4px;
      }
      .empty-state p {
        margin: 0;
        color: #aab8cb;
      }
      @media (max-width: 1200px) {
        .pokemon-grid {
          display: flex;
        }
      }
      @media (max-width: 1180px) {
        .pokemon-card {
          grid-template-columns: 40px 58px minmax(120px, 1fr) auto minmax(240px, 1fr);
          padding: 8px 12px;
        }
      }
      @media (max-width: 900px) {
        .pokemon-card {
          grid-template-columns: 38px 52px minmax(90px, 1fr) auto minmax(210px, 1fr);
        }
        .ev-yield-inline { grid-column: 4; }
        .card-data { grid-column: 5; }
        .quick-stats {
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 4px;
        }
      }
      @media (max-width: 900px) {
        .pokemon-header .header-filters .header-filter {
          width: 145px;
        }
      }
      @media (max-width: 700px) {
        .pokemon-header {
          flex-wrap: wrap;
        }
        .pokemon-header .header-filters {
          width: 100%;
          margin-left: 0;
        }
        .pokemon-header .header-filters .header-filter {
          flex: 1 1 0;
          width: auto;
          min-width: 0;
          margin-left: 0;
        }
        .filter-bar {
          grid-template-columns: 1fr;
        }
        .pokemon-grid {
          display: flex;
          flex-direction: column;
        }
        .pokemon-card {
          min-height: 82px;
          grid-template-columns: 40px 52px minmax(90px, 1fr) auto;
          padding: 6px 10px;
        }
        .pokemon-art,
        .card-top {
          height: 70px;
        }
        .pokemon-art img {
          width: 54px;
          height: 54px;
        }
        .art-glow {
          width: 44px;
          height: 44px;
        }
        .ev-yield-inline { grid-column: 4; }
        .card-data { grid-column: 1 / -1; grid-row: 2; }
        .quick-stats { grid-template-columns: repeat(6, minmax(32px, 1fr)); }
        .quick-stats div {
          height: 38px;
        }
      }
      @media (max-width: 360px) {
        .pokemon-header .header-filters {
          flex-wrap: wrap;
        }
        .pokemon-header .header-filters .header-filter {
          flex: 1 1 100%;
        }
      }
      @media (max-width: 390px) {
        .pokemon-grid {
          display: flex;
          flex-direction: column;
        }
        .pokemon-card {
          min-height: 74px;
          grid-template-columns: 36px 46px minmax(70px, 1fr) auto;
          padding: 6px 8px;
        }
        .pokemon-art,
        .card-top {
          height: 64px;
        }
        .pokemon-art img {
          width: 48px;
          height: 48px;
        }
        .quick-stats { grid-template-columns: repeat(6, minmax(32px, 1fr)); }
        .card-data { display: none; }
        .pokemon-header .header-filters .header-filter {
          width: auto;
        }
      }
    `,
  ],
})
export class SerebiiTable implements OnDestroy {
  game = input<GameOption>({ id: '', label: 'Pokédex', gradient: '', hasAbilities: false });
  pokemonList = input<PokemonEntry[]>([]);
  favoriteIds = input<string[]>([]);
  favoriteToggled = output<string>();
  initialPokemon = input<PokemonEntry | null>(null);
  detailsOnly = input(false);
  pokemonOpened = output<PokemonEntry>();
  backToRegions = output<void>();
  detailVisibility = output<boolean>();
  search = signal('');
  selectedType = signal('All');
  selectedVersion = signal('All');
  versionOptions = computed<SelectOption[]>(() => {
    const config = versionFilterForGame(this.game().id);
    if (!config) return [];
    return [{ value: 'All', label: 'Wszystkie' }, ...config.options];
  });
  favoriteIdSet = computed(() => new Set(this.favoriteIds()));
  availableTypes = computed(() => [...new Set(this.pokemonList().flatMap((pokemon) => pokemon.types))].sort());
  typeOptions = computed<SelectOption[]>(() => [
    { value: 'All', label: 'Wszystkie' },
    ...this.availableTypes().map((type) => ({ value: type, label: type, icon: `/${type.toLowerCase()}.svg` })),
  ]);
  eraOptions = computed<SelectOption[]>(() => {
    if (this.evolutionEras().length) {
      return this.evolutionEras().map((era) => ({ value: era.id, label: era.label }));
    }
    return this.moveEras().map((era) => ({ value: `move:${era.id}`, label: era.label }));
  });
  filteredPokemon = computed(() => {
    const query = this.search().trim().toLowerCase();
    const type = this.selectedType();
    const seenPokemon = new Set<string>();
    return this.pokemonList().filter((pokemon) => {
      const matchesSearch = !query || pokemon.name.toLowerCase().includes(query) || pokemon.dex.includes(query);
      const matchesType = type === 'All' || pokemon.types.includes(type);
      const matchesVersion = isAvailableInVersion(this.game().id, this.selectedVersion(), pokemon);
      if (!matchesSearch || !matchesType || !matchesVersion || seenPokemon.has(pokemon.sprite)) return false;
      seenPokemon.add(pokemon.sprite);
      return true;
    });
  });
  selectedPokemon = signal<PokemonEntry | null>(null);
  showShiny = signal(false);
  regionalFormOptions = signal<RegionalFormOption[]>([]);
  selectedRegionalForm = signal('');
  selectedMoveEraId = signal('');
  moveEras = signal<{ id: string; label: string; moves: MoveDisplayEntry[] }[]>([]);
  moves = signal<MoveDisplayEntry[]>([]);
  movesLoading = signal(false);
  movesError = signal(false);
  evolutionRoot = signal<EvolutionTreeNode | null>(null);
  evolutionEras = signal<EvolutionEra[]>([]);
  selectedEvolutionEraId = signal('');
  sharedEraValue = signal('');
  evolutionLoading = signal(false);
  evolutionError = signal(false);
  private moveRequest = 0;
  private moveDetailsRequest = 0;
  private evolutionRequest = 0;
  private regionalFormRequest = 0;
  private preservedEraValue = '';
  private lastGameId = '';
  private detailWasOpen = false;
  private previouslyFocused: HTMLElement | null = null;
  private savedScrollY = 0;
  private readonly detailPanel = viewChild<ElementRef<HTMLElement>>('detailPanel');
  private readonly detailClose = viewChild<ElementRef<HTMLButtonElement>>('detailClose');
  private readonly versionGroups = VERSION_GROUPS;
  readonly requiresGameChoice = computed(() => !VERSION_GROUPS[this.game().id]);

  /** DLC games use separate version groups for evolution details; move data stays on the base game group. */
  private evolutionVersionGroup(gameId: string): string | undefined {
    return DLC_VERSION_GROUPS[gameId] ?? this.versionGroups[gameId];
  }

  constructor() {
    effect(() => {
      const pokemon = this.initialPokemon();
      if (pokemon) {
        this.preservedEraValue = '';
        this.selectedPokemon.set(pokemon);
        this.selectedMoveEraId.set('');
        this.detailVisibility.emit(true);
      }
    });
    // A new Pokédex must not keep a filter that has no matching Pokémon in it.
    effect(() => {
      const gameId = this.game().id;
      if (gameId === this.lastGameId) return;
      this.lastGameId = gameId;
      this.search.set('');
      this.selectedType.set('All');
      this.selectedVersion.set('All');
    });
    effect(() => {
      const types = this.availableTypes();
      const selected = this.selectedType();
      if (selected !== 'All' && !types.includes(selected)) this.selectedType.set('All');
    });
    effect(() => {
      const versions = this.versionOptions();
      const selected = this.selectedVersion();
      if (versions.length && !versions.some((option) => option.value === selected)) {
        this.selectedVersion.set('All');
      }
    });
    effect(() => {
      const pokemon = this.selectedPokemon();
      if (!pokemon) return;
      if (this.requiresGameChoice()) void this.loadMoveEras(pokemon);
      else void this.loadMoves(pokemon, this.game().id);
    });
    effect(() => {
      const pokemon = this.selectedPokemon();
      this.showShiny.set(false);
      if (pokemon) void this.loadRegionalFormOptions(pokemon);
      else {
        this.regionalFormOptions.set([]);
        this.selectedRegionalForm.set('');
      }
    });
    effect(() => {
      const pokemon = this.selectedPokemon();
      const gameId = this.game().id;
      if (pokemon) void this.loadEvolution(pokemon, gameId);
    });
    effect(() => {
      if (!this.requiresGameChoice()) return;
      const era = this.evolutionEras().find((item) => item.id === this.selectedEvolutionEraId());
      if (era) this.evolutionRoot.set(era.tree);
    });
    effect(() => {
      if (!this.requiresGameChoice()) return;
      const era = this.moveEras().find((item) => item.id === this.selectedMoveEraId());
      if (era) {
        this.moves.set(era.moves);
        void this.enrichMoves(era.moves);
      }
    });
    effect(() => {
      const selected = this.selectedPokemon();
      if (!selected || selected.evYield) return;
      const id = this.pokemonId(selected);
      const refreshed = this.pokemonList().find((pokemon) => this.pokemonId(pokemon) === id);
      if (refreshed?.evYield) this.selectedPokemon.set(refreshed);
    });
    effect(() => {
      const open = !!this.selectedPokemon();
      if (open === this.detailWasOpen) return;
      this.detailWasOpen = open;
      if (open) {
        this.previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        this.savedScrollY = window.scrollY;
        document.body.style.overflow = 'hidden';
        setTimeout(() => {
          if (this.selectedPokemon()) this.detailClose()?.nativeElement.focus();
        }, 0);
      } else {
        document.body.style.overflow = '';
        const scrollY = this.savedScrollY;
        const target = this.previouslyFocused;
        this.previouslyFocused = null;
        setTimeout(() => {
          window.scrollTo({ top: scrollY });
          if (target?.isConnected) target.focus({ preventScroll: true });
        }, 0);
      }
    });
  }

  ngOnDestroy(): void {
    this.cancelDetailsRequests();
    document.body.style.overflow = '';
    const target = this.previouslyFocused;
    this.previouslyFocused = null;
    if (this.detailWasOpen && target?.isConnected) setTimeout(() => target.focus({ preventScroll: true }), 0);
  }

  private cancelDetailsRequests(): void {
    this.moveRequest++;
    this.moveDetailsRequest++;
    this.evolutionRequest++;
    this.regionalFormRequest++;
  }

  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.selectedPokemon() || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.detailsOnly()) this.backToRegions.emit();
      else this.closeDetails();
      return;
    }
    if (event.key === 'Tab') this.keepFocusInside(event);
  }

  private keepFocusInside(event: KeyboardEvent): void {
    const panel = this.detailPanel()?.nativeElement;
    if (!panel) return;
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.offsetParent !== null || element === document.activeElement);
    if (!focusable.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (event.shiftKey && (active === first || !panel.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  private async loadMoveEras(pokemon: PokemonEntry): Promise<void> {
    this.moveRequest++;
    this.moveDetailsRequest++;
    const request = this.moveRequest;
    this.moves.set([]);
    this.moveEras.set([]);
    this.selectedMoveEraId.set('');
    this.movesLoading.set(true);
    this.movesError.set(false);
    try {
      const data = await loadPokemonMoves(this.pokemonId(pokemon));
      if (request !== this.moveRequest) return;
      const byGeneration = new Map<number, Map<string, { level: number; url: string }>>();
      for (const entry of data.moves) {
        for (const detail of entry.version_group_details) {
          const generation = GENERATION_BY_VERSION_GROUP[detail.version_group.name];
          if (!generation || detail.move_learn_method.name !== 'level-up') continue;
          const moves = byGeneration.get(generation) ?? new Map<string, { level: number; url: string }>();
          const name = entry.move.name;
          const previousMove = moves.get(name);
          if (!previousMove || detail.level_learned_at < previousMove.level) moves.set(name, { level: detail.level_learned_at, url: entry.move.url });
          byGeneration.set(generation, moves);
        }
      }
      const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
      const snapshots = [...byGeneration.entries()].sort(([a], [b]) => a - b).map(([generation, moves]) => ({
        generation,
        moves: [...moves.entries()].map(([slug, move]) => ({ name: formatResource(slug), level: move.level, url: move.url })).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)),
      }));
      const eras: { id: string; label: string; moves: MoveDisplayEntry[] }[] = [];
      for (const snapshot of snapshots) {
        const signature = JSON.stringify(snapshot.moves);
        const previous = eras.at(-1);
        if (previous && previous.id.split(':')[1] === String(snapshot.generation - 1) && JSON.stringify(previous.moves) === signature) {
          previous.id = `${previous.id.split(':')[0]}:${snapshot.generation}`;
          previous.label = `Gen. ${roman[Number(previous.id.split(':')[0]) - 1]}–${roman[snapshot.generation - 1]}`;
        } else {
          eras.push({ id: `${snapshot.generation}:${snapshot.generation}`, label: `Gen. ${roman[snapshot.generation - 1]}`, moves: snapshot.moves });
        }
      }
      this.moveEras.set(eras);
      if (eras.length) {
        if (!this.sharedEraValue()) this.sharedEraValue.set(`move:${eras[0].id}`);
        this.syncMoveEraToSharedSelection();
      }
    } catch {
      if (request === this.moveRequest) this.movesError.set(true);
    } finally {
      if (request === this.moveRequest) this.movesLoading.set(false);
    }
  }

  private async loadMoves(pokemon: PokemonEntry, gameId: string): Promise<void> {
    const versionGroup = this.versionGroups[gameId];
    if (!versionGroup) { this.moves.set([]); return; }
    const request = ++this.moveRequest;
    this.movesLoading.set(true);
    this.movesError.set(false);
    try {
      const data = await loadPokemonMoves(this.pokemonId(pokemon));
      if (request !== this.moveRequest) return;
      const movesByName = new Map<string, MoveDisplayEntry>();
      for (const { move, version_group_details } of data.moves) {
        const detail = version_group_details.find((item) => item.version_group.name === versionGroup && item.move_learn_method.name === 'level-up');
        if (!detail) continue;
        const name = formatResource(move.name);
        const previous = movesByName.get(name);
        if (!previous || detail.level_learned_at < previous.level) {
          movesByName.set(name, { name, level: detail.level_learned_at, url: move.url });
        }
      }
      const moves = [...movesByName.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
      this.moves.set(moves);
      await this.enrichMoves(moves, request);
    } catch {
      if (request === this.moveRequest) this.movesError.set(true);
    } finally {
      if (request === this.moveRequest) this.movesLoading.set(false);
    }
  }

  private async enrichMoves(moves: MoveDisplayEntry[], parentRequest = this.moveRequest): Promise<void> {
    const request = ++this.moveDetailsRequest;
    this.movesLoading.set(true);
    const enriched: MoveDisplayEntry[] = [];
    for (let index = 0; index < moves.length; index += 8) {
      const batch = await Promise.all(moves.slice(index, index + 8).map(async (move) => {
        try {
          const details = await loadMoveDetails(move.url);
          return { ...move, type: details.type, category: details.category, power: details.power };
        } catch {
          return move;
        }
      }));
      if (request !== this.moveDetailsRequest || parentRequest !== this.moveRequest) return;
      enriched.push(...batch);
    }
    if (request === this.moveDetailsRequest && parentRequest === this.moveRequest) {
      this.moves.set(enriched);
      this.movesLoading.set(false);
    }
  }

  moveCategoryLabel(category: MoveCategory): string {
    return MOVE_CATEGORY_LABELS[category];
  }

  private async loadEvolution(pokemon: PokemonEntry, gameId: string): Promise<void> {
    const request = ++this.evolutionRequest;
    const preferredEraValue = this.preservedEraValue;
    this.evolutionRoot.set(null);
    this.evolutionEras.set([]);
    this.selectedEvolutionEraId.set('');
    this.evolutionLoading.set(true);
    this.evolutionError.set(false);
    try {
      const current = await loadEvolutionPokemon(this.pokemonId(pokemon));
      const species = await loadSpeciesChain(current.species.url);
      const root = await loadEvolutionChain(species.chainUrl);
      if (request !== this.evolutionRequest) return;
      const pathForm = this.regionalFormOnPathTo(root, current.species.name);
      const region = regionalFormRegion(current.name) ?? regionalFormRegion(pathForm ?? '');
      const rootSpecies = await loadSpeciesChain(root.species.url);
      const regionalRootForm = region
        ? rootSpecies.varieties.find(({ name }) => name === `${root.species.name}-${region}`)?.name
        : undefined;
      const rootForm = root.species.name === current.species.name
        ? current.name
        : regionalRootForm ?? root.species.name;
      if (this.requiresGameChoice()) {
        const debutGeneration = Math.max(species.generation, this.regionalFormGeneration(current.name) ?? 1);
        const eras = await this.buildEvolutionEras(root, rootForm, current, debutGeneration, request);
        if (request !== this.evolutionRequest) return;
        this.evolutionEras.set(eras);
        if (eras.length) {
          const era = this.preferredEvolutionEra(eras, preferredEraValue) ?? eras[0];
          this.sharedEraValue.set(era.id);
          this.selectSharedEra(era.id);
        }
      } else {
        const versionGroup = this.evolutionVersionGroup(gameId);
        const generation = this.generationForVersionGroup(versionGroup) ?? 9;
        const tree = await this.buildEvolutionTree(root, rootForm, '', current, versionGroup, gameId, generation, request);
        if (request !== this.evolutionRequest) return;
        this.evolutionRoot.set(tree);
      }
    } catch {
      if (request === this.evolutionRequest) this.evolutionError.set(true);
    } finally {
      if (request === this.evolutionRequest) this.evolutionLoading.set(false);
    }
  }

  private async buildEvolutionEras(
    root: EvolutionChainLink,
    rootForm: string,
    current: EvolutionPokemonApi,
    debutGeneration: number,
    request: number,
  ): Promise<EvolutionEra[]> {
    const pathForm = this.regionalFormOnPathTo(root, current.species.name);
    const regionalIdentity = regionalFormRegion(current.name) ? current.name : pathForm;
    const eligibleGroups = versionGroupSequence.flatMap((group) => {
      const generation = GENERATION_BY_VERSION_GROUP[group];
      const gameId = this.versionGroupIdFor(group);
      if (!gameId || !generation || generation < debutGeneration) return [];
      if (regionalIdentity && !this.regionalFormAvailable(regionalIdentity, group, generation)) return [];
      return [{ group, generation, gameId }];
    });
    const snapshots = await Promise.all(eligibleGroups.map(async ({ group, generation, gameId }) => {
      const tree = await this.buildEvolutionTree(root, rootForm, '', current, group, gameId, generation, request);
      return { group, generation, tree, signature: JSON.stringify(tree) };
    }));
    if (request !== this.evolutionRequest) return [];
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
    const distinctPerGeneration = new Map<number, Set<string>>();
    for (const snapshot of snapshots) {
      const signatures = distinctPerGeneration.get(snapshot.generation) ?? new Set<string>();
      signatures.add(snapshot.signature);
      distinctPerGeneration.set(snapshot.generation, signatures);
    }
    const runs: { start: typeof snapshots[number]; end: typeof snapshots[number] }[] = [];
    for (const snapshot of snapshots) {
      const previous = runs.at(-1);
      if (previous && previous.end.signature === snapshot.signature) {
        previous.end = snapshot;
      } else {
        runs.push({ start: snapshot, end: snapshot });
      }
    }
    return runs.map(({ start, end }) => {
      const label = start.generation === 8 && end.generation === 9
        ? 'Gen. IX'
        : start.generation === end.generation
          ? distinctPerGeneration.get(start.generation)?.size === 1
            ? `Gen. ${roman[start.generation - 1]}`
            : `Gen. ${roman[start.generation - 1]} · ${this.versionGroupLabel(start.group)}${end.group !== start.group ? `–${this.versionGroupLabel(end.group)}` : ''}`
          : `Gen. ${roman[start.generation - 1]}–${roman[end.generation - 1]}`;
      return { id: `${start.group}:${end.group}`, label, tree: start.tree };
    });
  }

  private preferredEvolutionEra(eras: EvolutionEra[], preferred: string): EvolutionEra | undefined {
    if (!eras.length) return undefined;
    if (!preferred) return eras[0];
    const exact = eras.find((era) => era.id === preferred);
    if (exact) return exact;
    const range = this.eraGenerationRange(preferred);
    if (!range) return eras[0];
    const [preferredStart, preferredEnd] = range;
    const scored = eras.map((era) => {
      const [start, end] = this.eraGenerationRange(era.id) ?? [1, 1];
      return {
        era,
        overlap: Math.min(end, preferredEnd) - Math.max(start, preferredStart) + 1,
        distance: Math.abs(start - preferredStart),
      };
    });
    const overlapping = scored
      .filter((item) => item.overlap > 0)
      .sort((a, b) => b.overlap - a.overlap || a.distance - b.distance);
    return (overlapping[0] ?? scored.sort((a, b) => a.distance - b.distance)[0])?.era;
  }

  private eraGenerationRange(value: string): [number, number] | undefined {
    if (value.startsWith('move:')) {
      const [start, end] = value.slice('move:'.length).split(':').map(Number);
      return Number.isFinite(start) && Number.isFinite(end) ? [start, end] : undefined;
    }
    const [startGroup, endGroup] = value.split(':');
    const start = this.generationForVersionGroup(startGroup);
    const end = this.generationForVersionGroup(endGroup ?? startGroup);
    if (start == null) return undefined;
    return [start, end ?? start];
  }

  selectSharedEra(value: string): void {
    this.sharedEraValue.set(value);
    if (value.startsWith('move:')) {
      this.selectedMoveEraId.set(value.slice('move:'.length));
      return;
    }
    this.selectedEvolutionEraId.set(value);
    this.syncMoveEraToSharedSelection();
  }

  private syncMoveEraToSharedSelection(): void {
    const era = this.evolutionEras().find((item) => item.id === this.sharedEraValue());
    const [startGroup, endGroup] = era?.id.split(':') ?? [];
    const startGeneration = startGroup ? this.generationForVersionGroup(startGroup) : undefined;
    const endGeneration = endGroup ? this.generationForVersionGroup(endGroup) : undefined;
    const generation = startGeneration === 8 && endGeneration === 9 ? 9 : startGeneration;
    if (generation == null) return;
    const matching = this.moveEras().find((item) => {
      const [start, end] = item.id.split(':').map(Number);
      return generation >= start && generation <= end;
    });
    if (matching && matching.id !== this.selectedMoveEraId()) this.selectedMoveEraId.set(matching.id);
  }

  private versionGroupIdFor(group: string): string | undefined {
    return VERSION_GROUP_TO_GAME[group];
  }

  private versionGroupLabel(group: string): string {
    return VERSION_GROUP_LABELS[group] ?? formatResource(group);
  }

  private generationForVersionGroup(versionGroup: string | undefined): number | undefined {
    if (!versionGroup) return undefined;
    return GENERATION_BY_VERSION_GROUP[versionGroup];
  }

  private async buildEvolutionTree(
    link: EvolutionChainLink,
    formName: string,
    condition: string,
    current: EvolutionPokemonApi,
    versionGroup: string | undefined,
    gameId: string,
    generation: number,
    request: number,
  ): Promise<EvolutionTreeNode> {
    const speciesInfo = await loadSpeciesChain(link.species.url);
    if (speciesInfo.generation > generation) {
      // Future baby forms can sit at the root of a chain even in games where only their evolved form exists.
      for (const child of link.evolves_to) {
        const childInfo = await loadSpeciesChain(child.species.url);
        if (childInfo.generation <= generation) {
          const detail = this.applicableEvolutionDetails(child.evolution_details, versionGroup)[0];
          const form = detail?.evolved_pokemon_form?.name ?? child.species.name;
          return this.buildEvolutionTree(child, form, '', current, versionGroup, gameId, generation, request);
        }
      }
      throw new Error('No species in this chain exists in the selected generation');
    }
    const data = await loadEvolutionPokemon(formName);
    const node: EvolutionTreeNode = {
      pokemon: this.evolutionEntry(data),
      name: this.evolutionDisplayName(data),
      formLabel: this.evolutionFormLabel(data),
      condition,
      isCurrent: data.name === current.name,
      children: [],
      megaForms: [],
      gigantamaxForms: [],
    };

    if (this.megaEvolutionsAvailable(gameId)) {
      const formNames = await loadMegaFormNames();
      const prefix = `${link.species.name}-mega`;
      const candidates = formNames.filter((name) => name === prefix || name.startsWith(`${prefix}-`));
      const megaForms: (EvolutionCard | null)[] = await Promise.all(candidates.map(async (name) => {
        try {
          const form = await loadMegaForm(name);
          if (!form.is_mega) return null;
          const mega = await loadEvolutionPokemon(form.pokemon.name);
          const formLabel = form.form_name ? formatResource(form.form_name) : this.evolutionFormLabel(mega);
          const condition = form.trigger_conditions.map((trigger) => trigger.name ? `Kamień: ${formatResource(trigger.name)}` : formatResource(trigger.trigger)).join(' · ') || 'Mega Ewolucja';
          return {
            pokemon: this.evolutionEntry(mega),
            name: this.evolutionDisplayName(mega),
            formLabel: formLabel.toLowerCase().includes('mega') ? formLabel : `Mega ${formLabel}`.trim(),
            condition,
            isCurrent: mega.name === current.name,
          } satisfies EvolutionCard;
        } catch {
          return null;
        }
      }));
      if (request !== this.evolutionRequest) return node;
      node.megaForms = megaForms.filter((form): form is EvolutionCard => form !== null);
    }

    if (versionGroup && ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'].includes(versionGroup)) {
      const gigantamaxNames = await loadGigantamaxNames();
      const speciesPrefix = `${link.species.name}-`;
      const candidates = gigantamaxNames.filter((name) => name.startsWith(speciesPrefix));
      const gigantamaxForms: (EvolutionCard | null)[] = await Promise.all(candidates.map(async (name) => {
        try {
          const gigantamax = await loadEvolutionPokemon(name);
          const suffix = name.slice(speciesPrefix.length).replace(/(?:^|-)gmax$/, '');
          return {
            pokemon: this.evolutionEntry(gigantamax),
            name: this.evolutionDisplayName(gigantamax),
            formLabel: suffix ? formatResource(suffix) : '',
            condition: 'Forma Gigantamax',
            isCurrent: gigantamax.name === current.name,
          } satisfies EvolutionCard;
        } catch {
          return null;
        }
      }));
      if (request !== this.evolutionRequest) return node;
      node.gigantamaxForms = gigantamaxForms.filter((form): form is EvolutionCard => form !== null);
    }

    const childTasks: Promise<EvolutionTreeNode>[] = [];
    for (const child of link.evolves_to) {
      const childSpecies = await loadSpeciesChain(child.species.url);
      if (childSpecies.generation > generation) continue;
      let details = this.applicableEvolutionDetails(child.evolution_details, versionGroup);
      const appliesToForm = (list: EvolutionDetail[]) =>
        list.some((detail) => !detail.required_pokemon_form || detail.required_pokemon_form.name === data.name);
      if (!appliesToForm(details)) {
        // DLC details can belong only to another form; use the base game methods then.
        const baseGroup = this.versionGroups[gameId];
        if (baseGroup && baseGroup !== versionGroup) {
          const baseDetails = this.applicableEvolutionDetails(child.evolution_details, baseGroup);
          if (appliesToForm(baseDetails)) details = baseDetails;
        }
      }
      if (!details.length) continue;
      // Keep methods for the current form. If none apply, keep all methods and show the form requirement.
      const compatibleDetails = details.filter((detail) =>
        !detail.required_pokemon_form || detail.required_pokemon_form.name === data.name,
      );
      if (compatibleDetails.length) details = compatibleDetails;
      const choices = new Map<string, { form: string; condition: string }>();
      for (const detail of details) {
        const sourceRegion = regionalFormRegion(data.name);
        const targetRegion = detail.evolved_pokemon_form
          ? regionalFormRegion(detail.evolved_pokemon_form.name)
          : undefined;
        if (sourceRegion && targetRegion && sourceRegion !== targetRegion) continue;
        let form = detail.evolved_pokemon_form?.name ?? child.species.name;
        const sourceRegionName = regionalFormRegion(data.name);
        const matchingRegionalForm = sourceRegionName
          ? childSpecies.varieties.find((variety) => variety.name === `${child.species.name}-${sourceRegionName}`)
          : undefined;
        if (sourceRegionName && form === child.species.name && matchingRegionalForm) form = matchingRegionalForm.name;
        const edgeCondition = this.evolutionCondition(detail, true);
        choices.set(`${form}|${edgeCondition}`, { form, condition: edgeCondition });
      }
      for (const choice of choices.values()) {
        childTasks.push(this.buildEvolutionTree(child, choice.form, choice.condition, current, versionGroup, gameId, generation, request));
      }
    }
    node.children = await Promise.all(childTasks);
    return node;
  }

  private applicableEvolutionDetails(details: EvolutionDetail[], versionGroup: string | undefined): EvolutionDetail[] {
    if (!details.length) return [{} as EvolutionDetail];
    if (!versionGroup) return details;
    const unversioned = details.filter((detail) => !detail.version_group);
    const exact = details.filter((detail) => detail.version_group?.name === versionGroup);
    if (exact.length) return [...unversioned, ...exact];
    const currentIndex = versionGroupSequence.indexOf(versionGroup);
    const earlier = details.filter((detail) => {
      const index = versionGroupSequence.indexOf(detail.version_group?.name ?? '');
      return index >= 0 && currentIndex >= 0 && index < currentIndex;
    });
    const latestIndex = Math.max(-1, ...earlier.map((detail) => versionGroupSequence.indexOf(detail.version_group?.name ?? '')));
    return [...unversioned, ...earlier.filter((detail) => versionGroupSequence.indexOf(detail.version_group?.name ?? '') === latestIndex)];
  }

  private regionalFormOnPathTo(
    link: EvolutionChainLink,
    targetSpecies: string,
    inheritedForm = '',
  ): string | undefined {
    const findPaths = (node: EvolutionChainLink, form: string): string[] => {
      if (node.species.name === targetSpecies) return [form];
      return node.evolves_to.flatMap((child) => {
        const details = child.evolution_details.length ? child.evolution_details : [{} as EvolutionDetail];
        return details.flatMap((detail) => {
          const regionalForm = [
            detail.required_pokemon_form?.name,
            detail.evolved_pokemon_form?.name,
          ].find((name): name is string => !!name && regionalFormRegion(name) !== null);
          return findPaths(child, regionalForm ?? form);
        });
      });
    };
    const paths = findPaths(link, inheritedForm);
    // Keep a regular evolution path regular when the chain also has regional branches.
    if (!paths.length || paths.includes('')) return undefined;
    return paths[0];
  }

  private megaEvolutionsAvailable(gameId: string): boolean {
    if (gameId === 'mega-evolution') return true;
    return ['x-y', 'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee', 'legends-za']
      .includes(this.versionGroups[gameId] ?? '');
  }

  private regionalFormAvailable(name: string, versionGroup: string | undefined, generation: number): boolean {
    const region = regionalFormRegion(name);
    if (!region || generation < (this.regionalFormGeneration(name) ?? 1)) return false;
    if (!versionGroup) return true;
    return (REGIONAL_FORM_GAMES[region] ?? []).includes(versionGroup);
  }

  private regionalFormGeneration(name: string): number | undefined {
    const region = regionalFormRegion(name);
    return region ? REGIONAL_FORM_GENERATION[region] : undefined;
  }

  private evolutionCondition(detail: EvolutionDetail, includeRequiredForm: boolean): string {
    const conditions: string[] = [];
    if (detail.min_level != null) conditions.push(`Poziom ${detail.min_level}`);
    else if (detail.trigger?.name === 'level-up') conditions.push('Awans poziomu');
    if (detail.min_happiness != null) conditions.push(`Przyjaźń ≥ ${detail.min_happiness}`);
    if (detail.min_affection != null) conditions.push(`Przywiązanie ≥ ${detail.min_affection}`);
    if (detail.min_beauty != null) conditions.push(`Piękno ≥ ${detail.min_beauty}`);
    if (detail.item) conditions.push(`Użyj: ${formatResource(detail.item.name)}`);
    if (detail.held_item) conditions.push(`Trzyma: ${formatResource(detail.held_item.name)}`);
    if (detail.time_of_day) conditions.push(TIME_OF_DAY_LABELS[detail.time_of_day] ?? formatResource(detail.time_of_day));
    if (detail.location) conditions.push(`Miejsce: ${formatResource(detail.location.name)}`);
    if (detail.known_move) conditions.push(`Zna atak: ${formatResource(detail.known_move.name)}`);
    if (detail.known_move_type) conditions.push(`Zna atak typu ${formatResource(detail.known_move_type.name)}`);
    if (detail.gender === 1) conditions.push('Samica');
    if (detail.gender === 2) conditions.push('Samiec');
    if (detail.trade_species) conditions.push(`Wymiana za ${formatResource(detail.trade_species.name)}`);
    else if (detail.trigger?.name === 'trade') conditions.push('Wymiana');
    if (detail.turn_upside_down) conditions.push('Odwróć konsolę');
    if (detail.needs_overworld_rain) conditions.push('Deszcz na zewnątrz');
    if (detail.near_special_rock) conditions.push('Przy specjalnej skale');
    if (detail.needs_multiplayer) conditions.push('Tryb wieloosobowy');
    if (detail.party_species) conditions.push(`W drużynie: ${formatResource(detail.party_species.name)}`);
    if (detail.party_type) conditions.push(`Pokémon typu ${formatResource(detail.party_type.name)} w drużynie`);
    if (detail.region) conditions.push(`Region: ${formatResource(detail.region.name)}`);
    if (detail.used_move) conditions.push(`Użyj ataku: ${formatResource(detail.used_move.name)}`);
    if (detail.min_steps != null) conditions.push(`${detail.min_steps} kroków`);
    if (detail.min_move_count != null) conditions.push(`Użyj ataku ${detail.min_move_count} razy`);
    if (detail.min_damage_taken != null) conditions.push(`Otrzymaj ${detail.min_damage_taken} obrażeń`);
    if (detail.relative_physical_stats != null) conditions.push(detail.relative_physical_stats > 0 ? 'Atak wyższy od obrony' : detail.relative_physical_stats < 0 ? 'Obrona wyższa od ataku' : 'Atak równy obronie');
    if (detail.condition_expression) conditions.push('Szczególny warunek formy');
    if (includeRequiredForm && detail.required_pokemon_form) {
      conditions.push(`Wymaga formy ${formatResource(detail.required_pokemon_form.name)}`);
    }
    if (!conditions.length && detail.trigger) conditions.push(formatResource(detail.trigger.name));
    return conditions.join(' · ') || 'Szczegóły ewolucji niedostępne';
  }

  private evolutionEntry(data: EvolutionPokemonApi): PokemonEntry {
    const stat = (name: string) => data.stats.find((entry) => entry.stat.name === name)?.base_stat ?? 0;
    const speciesNumber = Number(data.species.url.match(/pokemon-species\/(\d+)/)?.[1] ?? data.id);
    return {
      dex: `#${String(speciesNumber).padStart(3, '0')}`,
      speciesId: speciesNumber,
      sprite: data.sprites.front_default ?? spriteUrl(data.id),
      spriteId: String(data.id),
      name: this.evolutionDisplayName(data),
      slug: data.name,
      types: data.types.map(({ type }) => formatResource(type.name)),
      abilities: data.abilities.map(({ ability, is_hidden }) =>
        formatResource(ability.name) + (is_hidden ? ' (ukryta)' : ''),
      ),
      hp: stat('hp'), atk: stat('attack'), def: stat('defense'),
      spAtk: stat('special-attack'), spDef: stat('special-defense'), spd: stat('speed'),
      evYield: data.stats.filter((entry) => entry.effort > 0).map((entry) => ({ stat: entry.stat.name, amount: entry.effort })),
    };
  }

  private evolutionDisplayName(data: EvolutionPokemonApi): string {
          const baseName = data.name.startsWith(`${data.species.name}-`) ? data.species.name : data.name;
    return formatResource(baseName);
  }

  private evolutionFormLabel(data: EvolutionPokemonApi): string {
    const suffix = data.name.startsWith(`${data.species.name}-`) ? data.name.slice(data.species.name.length + 1) : '';
    return suffix ? formatResource(suffix) : '';
  }

  evolutionCardLabel(prefix: string, card: Pick<EvolutionCard, 'name' | 'formLabel' | 'condition' | 'isCurrent'>): string {
    const details = [card.formLabel, card.condition, card.isCurrent ? 'Wybrany Pokémon' : '']
      .filter(Boolean)
      .join(' · ');
    return `${prefix}${card.name}${details ? ` (${details})` : ''}`;
  }

  openEvolution(evolution: EvolutionCard): void {
    this.preservedEraValue = this.sharedEraValue();
    const slug = evolution.pokemon.slug;
    const pokemon = { ...evolution.pokemon, name: slug ? pokemonDisplayName(slug) : evolution.name };
    this.selectedPokemon.set(pokemon);
    this.resetDetailScroll();
    this.pokemonOpened.emit(pokemon);
  }

  private resetDetailScroll(): void {
    const panel = this.detailPanel()?.nativeElement;
    if (panel) panel.scrollTop = 0;
  }

  private async loadRegionalFormOptions(pokemon: PokemonEntry): Promise<void> {
    const request = ++this.regionalFormRequest;
    this.regionalFormOptions.set([]);
    this.selectedRegionalForm.set('');
    try {
      const current = await loadEvolutionPokemon(this.pokemonId(pokemon));
      const species = await loadSpeciesChain(current.species.url);
      const regionalNames = species.varieties
        .map(({ name }) => name)
        .filter((name) => regionalFormRegion(name) !== null);
      if (request !== this.regionalFormRequest || !regionalNames.length) return;

      const defaultVariety = species.varieties.find((variety) => variety.is_default)?.name ?? current.species.name;
      const names = [...new Set([defaultVariety, ...regionalNames])];
      const regionLabels: Record<string, string> = {
        alola: 'Alola', galar: 'Galar', hisui: 'Hisui', paldea: 'Paldea',
      };
      this.regionalFormOptions.set(names.map((name) => {
        const region = regionalFormRegion(name);
        if (!region) return { name, label: 'Zwykła' };
        const regionIndex = name.lastIndexOf(`-${region}`);
        const suffix = regionIndex >= 0 ? name.slice(regionIndex + region.length + 2) : '';
        const regionLabel = regionLabels[region] ?? formatResource(region);
        return { name, label: suffix ? `${regionLabel} · ${formatResource(suffix)}` : regionLabel };
      }));
      this.selectedRegionalForm.set(
        regionalFormRegion(current.name) ? current.name : defaultVariety,
      );
    } catch {
      if (request === this.regionalFormRequest) this.regionalFormOptions.set([]);
    }
  }

  async selectRegionalForm(name: string): Promise<void> {
    this.preservedEraValue = this.sharedEraValue();
    const request = ++this.regionalFormRequest;
    try {
      const data = await loadEvolutionPokemon(name);
      if (request !== this.regionalFormRequest) return;
      const pokemon = this.evolutionEntry(data);
      pokemon.name = pokemonDisplayName(data.name);
      this.selectedRegionalForm.set(name);
      this.selectedPokemon.set(pokemon);
      this.resetDetailScroll();
      this.pokemonOpened.emit(pokemon);
    } catch {
      // Leave the current details open when the selected form cannot be loaded.
    }
  }

  isFavorite(pokemon: PokemonEntry): boolean {
    return this.favoriteIdSet().has(this.pokemonId(pokemon));
  }

  pokemonId(pokemon: PokemonEntry): string {
    return pokemon.spriteId ?? pokemonIdFromSprite(pokemon.sprite, pokemon.dex);
  }

  detailSprite(pokemon: PokemonEntry): string {
    return this.showShiny() ? shinySpriteUrl(this.pokemonId(pokemon)) : pokemon.sprite;
  }

  onSpriteError(event: Event): void {
    useFallbackSprite(event);
  }

  onDetailSpriteError(event: Event): void {
    // A missing shiny sprite first falls back to the regular sprite.
    if (this.showShiny()) {
      this.showShiny.set(false);
      return;
    }
    useFallbackSprite(event);
  }

  evStatLabel(stat: string): string {
    return EV_STAT_LABELS[stat] ?? stat;
  }

  statPercent(value: number): number {
    return Math.max(0, Math.min(100, Math.round((value / 180) * 100)));
  }

  clearSearch(input: HTMLInputElement): void {
    this.search.set('');
    input.focus();
  }

  openDetails(pokemon: PokemonEntry): void {
    this.preservedEraValue = '';
    this.selectedPokemon.set(pokemon);
    this.detailVisibility.emit(true);
    this.pokemonOpened.emit(pokemon);
  }
  closeDetails(): void {
    this.preservedEraValue = '';
    this.cancelDetailsRequests();
    this.selectedPokemon.set(null);
    this.detailVisibility.emit(false);
  }
}
