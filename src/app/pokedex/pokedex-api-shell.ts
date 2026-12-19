import { ChangeDetectionStrategy, Component, computed, effect, OnDestroy, signal, viewChild } from '@angular/core';
import { GameOption, PokemonEntry, RegionGroup } from './pokedex.model';
import {
  cachedEntryDex,
  dexLabel,
  formatResource,
  pokemonDisplayName,
  pokemonIdFromSprite,
  pokemonSlug,
  regionalFormBase,
  regionalFormRegion,
  slugifyName,
  speciesIdFromUrl,
  spriteUrl,
  useFallbackSprite,
} from './pokemon-utils';
import { RegionSelector } from './region-selector';
import { SerebiiTable } from './serebii-table';

interface PokedexEntry {
  entry_number: number;
  pokemon_species: { name: string };
}

interface PokemonApi {
  id: number;
  name: string;
  species: { url: string };
  sprites: { front_default: string | null };
  abilities: { ability: { name: string }; is_hidden: boolean }[];
  types: { type: { name: string } }[];
  stats: { base_stat: number; effort: number; stat: { name: string } }[];
}

type DexConfig = {
  slugs: string[];
  forms?: string[];
};

const GAME_DEX: Record<string, DexConfig> = {
  'red-blue': { slugs: ['kanto'] },
  yellow: { slugs: ['kanto'] },
  frlg: { slugs: ['kanto'] },
  'lets-go': { slugs: ['letsgo-kanto'] },
  'gold-silver': { slugs: ['original-johto'] },
  crystal: { slugs: ['original-johto'] },
  hgss: { slugs: ['updated-johto'] },
  'ruby-sapphire': { slugs: ['hoenn'] },
  emerald: { slugs: ['hoenn', 'updated-hoenn'] },
  'omega-ruby-alpha-sapphire': { slugs: ['updated-hoenn'] },
  'diamond-pearl': { slugs: ['original-sinnoh'] },
  platinum: { slugs: ['extended-sinnoh'] },
  'brilliant-diamond-shining-pearl': { slugs: ['original-sinnoh'] },
  'black-white': { slugs: ['original-unova'] },
  'black-2-white-2': { slugs: ['updated-unova'] },
  'x-y-central': { slugs: ['kalos-central'] },
  'x-y-coastal': { slugs: ['kalos-coastal'] },
  'x-y-mountain': { slugs: ['kalos-mountain'] },
  'sun-moon': { slugs: ['original-alola'], forms: ['alola'] },
  'ultra-sun-ultra-moon': { slugs: ['updated-alola'], forms: ['alola'] },
  'sword-shield': { slugs: ['galar'], forms: ['galar'] },
  'isle-of-armor': { slugs: ['isle-of-armor'], forms: ['galar'] },
  'crown-tundra': { slugs: ['crown-tundra'], forms: ['galar'] },
  'legends-arceus': { slugs: ['hisui'], forms: ['hisui'] },
  'scarlet-violet': { slugs: ['paldea'], forms: ['paldea'] },
  'teal-mask': { slugs: ['kitakami'], forms: ['paldea'] },
  'indigo-disk': { slugs: ['blueberry'], forms: ['paldea'] },
  'legends-z-a': { slugs: ['lumiose-city'] },
  'mega-evolution': { slugs: ['hyperspace'] },
  national: { slugs: ['national'] },
};

const REGIONAL_FORMS = ['alola', 'galar', 'hisui', 'paldea'];

const pokemonCache = new Map<string, PokemonEntry>();
const pokedexEntriesCache = new Map<string, { entry_number: number; name: string }[]>();
let regionalPokemonNames: Promise<string[]> | null = null;
let pokemonSpeciesIds: Promise<Map<string, number>> | null = null;

@Component({
  selector: 'app-pokedex-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RegionSelector, SerebiiTable],
  templateUrl: './pokedex-shell.html',
  styleUrl: './pokedex-shell.css',
})
export class PokedexShell implements OnDestroy {
  readonly regions = this.buildRegions();
  readonly selectedGame = signal<GameOption | null>(null);
  readonly pokemonList = signal<PokemonEntry[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly favoriteIds = signal<string[]>(this.readFavorites());
  readonly recentPokemon = signal<PokemonEntry[]>(this.readRecentPokemon());
  readonly initialPokemon = signal<PokemonEntry | null>(null);
  readonly homeSelectedPokemon = signal<PokemonEntry | null>(null);
  readonly recentListOnly = signal(false);
  readonly favoritesOnly = signal(false);
  readonly activeSection = signal<'home' | 'pokemon' | 'favorites' | 'history'>('home');
  readonly theme = signal<'t' | 'o'>(this.readTheme());
  readonly activePokemon = signal<PokemonEntry | null>(null);

  private readonly table = viewChild<SerebiiTable>('pokemonTable');
  private readonly detailOpen = signal(false);
  // 0 = start, 1 = lista lub szczegóły ze startu, 2 = szczegóły na liście.
  private readonly navigationLevel = computed(() => {
    if (this.selectedGame()) return this.detailOpen() ? 2 : 1;
    return this.homeSelectedPokemon() ? 1 : 0;
  });
  private skipNextHistorySync = false;
  private restoringHistory = false;
  private restoreHistoryToken = 0;

  constructor() {
    this.applyTheme(this.theme());
    const initialHash = typeof location !== 'undefined' ? location.hash : '';
    if (typeof window !== 'undefined' && typeof history !== 'undefined') {
      history.replaceState({ pokedexLevel: 0 }, '', '#/');
      window.addEventListener('popstate', this.handlePopState);
    }
    // Each app level gets a browser history entry, so the native edge-swipe
    // gesture and the Android back button move through the Pokédex instead of
    // leaving the page. The hash keeps a shareable address for the same state.
    effect(() => {
      const level = this.navigationLevel();
      const hash = this.currentHash();
      if (this.skipNextHistorySync) {
        this.skipNextHistorySync = false;
        return;
      }
      if (this.restoringHistory) return;
      this.syncHistoryLevel(level, hash);
    });
    void this.restoreFromUrl(initialHash);
  }

  onPokemonOpened(pokemon: PokemonEntry): void {
    this.activePokemon.set(pokemon);
    this.recordRecentlyViewed(pokemon);
  }

  onSpriteError(event: Event): void {
    useFallbackSprite(event);
  }

  skipToContent(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus({ preventScroll: true });
    main?.scrollIntoView({ block: 'start' });
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') window.removeEventListener('popstate', this.handlePopState);
  }

  onDetailVisibility(open: boolean): void {
    this.detailOpen.set(open);
  }

  /** The selected view is kept, so a failed load can be repeated without losing the choice. */
  retry(): void {
    const game = this.selectedGame();
    if (!game) return;
    if (game.id === 'favorites') void this.selectFavorites();
    else if (game.id === 'recent') this.showRecentPokemon();
    else if (game.id === 'national') void this.selectAllPokemon();
    else void this.selectGame(game);
  }

  private readonly handlePopState = (event: PopStateEvent): void => {
    this.restoreHistoryToken++;
    this.restoringHistory = false;
    const target = this.readHistoryLevel(event.state);
    const before = this.navigationLevel();
    if (target > before) {
      // Forward navigation restores the view from the URL saved in the history entry.
      const token = ++this.restoreHistoryToken;
      this.restoringHistory = true;
      const hash = location.hash || '#/';
      void this.restoreForwardHistory(hash, token);
      return;
    }
    let guard = 0;
    while (this.navigationLevel() > target && guard++ < 4) this.stepBack();
    if (this.navigationLevel() !== before) {
      this.skipNextHistorySync = true;
    } else if (this.navigationLevel() !== target) {
      history.replaceState({ pokedexLevel: this.navigationLevel() }, '', this.currentHash());
    }
  };

  private async restoreForwardHistory(hash: string, token: number): Promise<void> {
    try {
      await this.restoreFromUrl(hash, token);
    } finally {
      if (token !== this.restoreHistoryToken) return;
      this.restoringHistory = false;
      if (typeof history !== 'undefined') {
        const level = this.navigationLevel();
        const current = this.currentHash();
        if (location.hash !== current || this.historyLevel() !== level) {
          history.replaceState({ pokedexLevel: level }, '', current);
        }
      }
    }
  }

  private stepBack(): void {
    if (this.selectedGame()) {
      if (this.detailOpen()) {
        this.table()?.closeDetails();
      } else {
        this.backToRegions();
      }
      return;
    }
    if (this.homeSelectedPokemon()) this.homeSelectedPokemon.set(null);
  }

  private syncHistoryLevel(level: number, hash: string): void {
    if (typeof history === 'undefined') return;
    const current = this.historyLevel();
    if (level > current) history.pushState({ pokedexLevel: level }, '', hash);
    else if (level < current) history.go(level - current);
    else if (location.hash !== hash) history.replaceState({ pokedexLevel: level }, '', hash);
  }

  private currentHash(): string {
    const game = this.selectedGame();
    if (game) {
      const detail = this.detailOpen() ? this.activePokemon() : null;
      if (detail) return `#/${game.id}/${pokemonSlug(detail)}`;
      return `#/${game.id}`;
    }
    const homeDetail = this.homeSelectedPokemon();
    return homeDetail ? `#/pokemon/${pokemonSlug(homeDetail)}` : '#/';
  }

  private async restoreFromUrl(initialHash: string, historyToken?: number): Promise<void> {
    const raw = initialHash.replace(/^#\/?/, '');
    const [first, second] = raw.split('/').filter(Boolean);
    if (!first) return;
    const isCurrent = (): boolean => historyToken == null || historyToken === this.restoreHistoryToken;
    if (first === 'favorites') {
      await this.selectFavorites();
      if (!isCurrent() || this.selectedGame()?.id !== 'favorites') return;
      if (second) await this.openDeepLinkedPokemon('favorites', second);
    } else if (first === 'history' || first === 'recent') {
      this.showRecentPokemon();
      if (!isCurrent() || this.selectedGame()?.id !== 'recent') return;
      if (second) await this.openDeepLinkedPokemon('recent', second);
    } else if (first === 'national') {
      await this.selectAllPokemon();
      if (!isCurrent() || this.selectedGame()?.id !== 'national') return;
      if (second) await this.openDeepLinkedPokemon('national', second);
    } else if (first === 'pokemon') {
      if (second) await this.openDeepLinkedPokemon(null, second);
    } else {
      const game = this.regions.flatMap((region) => region.games).find((item) => item.id === first);
      if (game) {
        await this.selectGame(game);
        if (!isCurrent() || this.selectedGame()?.id !== game.id) return;
        if (second) await this.openDeepLinkedPokemon(game.id, second);
      }
    }
  }

  private async openDeepLinkedPokemon(gameId: string | null, slug: string): Promise<void> {
    try {
      if (!gameId) {
        const data = await this.fetchPokemon(slug);
        if (!data) return;
        const pokemon = this.toPokemonEntry(data.id, data);
        this.activePokemon.set(pokemon);
        this.homeSelectedPokemon.set(pokemon);
        this.recordRecentlyViewed(pokemon);
        return;
      }
      if (GAME_DEX[gameId]) {
        const entries = await this.loadPokedexEntries(gameId);
        const entry = entries.find((item) => item.name === slug)
          ?? entries.find((item) => slugifyName(item.name) === slug);
        if (entry) {
          const [pokemon] = await this.loadPokemon([entry]);
          if (pokemon) {
            this.activePokemon.set(pokemon);
            this.initialPokemon.set(pokemon);
            this.recordRecentlyViewed(pokemon);
          }
          return;
        }
      }
      const data = await this.fetchPokemon(slug);
      if (!data) return;
      const pokemon = this.toPokemonEntry(data.id, data);
      this.activePokemon.set(pokemon);
      this.initialPokemon.set(pokemon);
      this.recordRecentlyViewed(pokemon);
    } catch {
      // An unreachable deep link falls back to the plain list.
    }
  }

  private historyLevel(): number {
    try {
      return this.readHistoryLevel(history.state);
    } catch {
      return 0;
    }
  }

  private readHistoryLevel(state: unknown): number {
    const value = (state as { pokedexLevel?: unknown } | null)?.pokedexLevel;
    return typeof value === 'number' ? value : 0;
  }
  private requestId = 0;
  private loadController: AbortController | null = null;
  private readonly favoriteIdSet = computed(() => new Set(this.favoriteIds()));
  readonly recentPreview = computed(() => this.recentPokemon().slice(0, 4));
  readonly homeDetailGame: GameOption = { id: 'recent-detail', label: 'Pokémon', gradient: '#171c24', hasAbilities: true };
  readonly homePokemonList = computed(() => {
    const pokemon = this.homeSelectedPokemon();
    return pokemon ? [pokemon] : [];
  });

  private beginLoad(): { requestId: number; signal: AbortSignal } {
    this.loadController?.abort();
    const controller = new AbortController();
    this.loadController = controller;
    this.requestId++;
    return { requestId: this.requestId, signal: controller.signal };
  }

  private cancelLoad(): void {
    this.loadController?.abort();
    this.loadController = null;
    this.requestId++;
  }

  readonly visiblePokemon = computed(() => {
    const list = this.pokemonList();
    return this.favoritesOnly()
      ? list.filter((pokemon) => this.favoriteIdSet().has(this.pokemonId(pokemon)))
      : list;
  });

  toggleFavorite(id: string): void {
    const current = this.favoriteIds();
    const updated = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    this.favoriteIds.set(updated);
    try {
      localStorage.setItem('pokedex-favorite-ids', JSON.stringify(updated));
    } catch {
      // Keep favorites available for this session when storage is unavailable.
    }
  }

  private pokemonId(pokemon: PokemonEntry): string {
    return pokemon.spriteId ?? pokemonIdFromSprite(pokemon.sprite, pokemon.dex);
  }

  recordRecentlyViewed(pokemon: PokemonEntry): void {
    const id = this.pokemonId(pokemon);
    const numericId = Number(id);
    // Historia jest wspólna dla wszystkich gier, więc trzyma numer narodowy.
    // Formy alternatywne mają id >= 10000, więc używamy numeru gatunku z odpowiedzi API.
    const nationalId = pokemon.speciesId
      ?? (Number.isInteger(numericId) && numericId >= 1 && numericId < 10000 ? numericId : null);
    const entry = nationalId ? { ...pokemon, dex: dexLabel(nationalId) } : pokemon;
    const updated = [entry, ...this.recentPokemon().filter((item) => this.pokemonId(item) !== id)].slice(0, 20);
    this.recentPokemon.set(updated);
    if (this.recentListOnly()) this.pokemonList.set(updated);
    this.persistHistory(updated);
    if (!entry.evYield) void this.loadMissingEvYield(entry);
  }

  openRecentPokemon(pokemon: PokemonEntry): void {
    this.activePokemon.set(pokemon);
    this.recordRecentlyViewed(pokemon);
    this.homeSelectedPokemon.set(pokemon);
  }

  showRecentPokemon(): void {
    this.cancelLoad();
    this.detailOpen.set(false);
    this.homeSelectedPokemon.set(null);
    this.initialPokemon.set(null);
    this.loading.set(false);
    this.loadError.set(null);
    this.activeSection.set('history');
    this.favoritesOnly.set(false);
    this.recentListOnly.set(true);
    this.selectedGame.set({ id: 'recent', label: 'Historia', gradient: '#192d46', hasAbilities: true });
    this.pokemonList.set(this.recentPokemon());
  }

  async selectFavorites(): Promise<void> {
    const { requestId, signal } = this.beginLoad();
    this.detailOpen.set(false);
    this.homeSelectedPokemon.set(null);
    this.initialPokemon.set(null);
    this.recentListOnly.set(false);
    this.activeSection.set('favorites');
    this.favoritesOnly.set(true);
    this.selectedGame.set({ id: 'favorites', label: 'Ulubione Pokémony', gradient: '#192d46', hasAbilities: true });
    const entries = this.favoriteIds().map((value) => Number(value))
      .filter((id) => Number.isInteger(id) && id > 0)
      .map((id) => ({ entry_number: id, name: String(id) }));
    this.pokemonList.set([]);
    this.loadError.set(null);
    if (!entries.length) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      await this.loadPokemon(entries, (batch) => {
        if (requestId === this.requestId) this.pokemonList.update((items) => [...items, ...batch]);
      }, signal);
    } catch {
      if (requestId === this.requestId && !this.pokemonList().length) {
        this.loadError.set('Nie udało się wczytać ulubionych. Sprawdź połączenie i spróbuj ponownie.');
      }
    } finally {
      if (requestId === this.requestId) this.loading.set(false);
    }
  }

  async selectGame(game: GameOption): Promise<void> {
    const { requestId, signal } = this.beginLoad();
    this.detailOpen.set(false);
    this.homeSelectedPokemon.set(null);
    this.initialPokemon.set(null);
    this.activeSection.set('pokemon');
    this.recentListOnly.set(false);
    this.favoritesOnly.set(false);
    this.selectedGame.set(game);
    this.loading.set(true);
    this.pokemonList.set([]);
    this.loadError.set(null);

    try {
      const entries = await this.loadPokedexEntries(game.id, signal);
      await this.loadPokemon(entries, (batch) => {
        if (requestId === this.requestId) this.pokemonList.update((items) => [...items, ...batch]);
      }, signal);
    } catch {
      if (requestId === this.requestId) {
        this.loadError.set('Nie udało się wczytać Pokédexu. Sprawdź połączenie i spróbuj ponownie.');
      }
    } finally {
      if (requestId === this.requestId) this.loading.set(false);
    }
  }

  async selectAllPokemon(): Promise<void> {
    const { requestId, signal } = this.beginLoad();
    this.detailOpen.set(false);
    this.homeSelectedPokemon.set(null);
    this.initialPokemon.set(null);
    this.activeSection.set('pokemon');
    this.recentListOnly.set(false);
    this.favoritesOnly.set(false);
    const nationalGame: GameOption = { id: 'national', label: 'Wszystkie Pokémony', gradient: '#192d46', hasAbilities: true };
    this.selectedGame.set(nationalGame);
    this.loading.set(true);
    this.pokemonList.set([]);
    this.loadError.set(null);

    try {
      const entries = [...await this.loadPokedexEntries('national', signal)];
      const knownEntries = new Set(entries.map((entry) => entry.name));
      entries.push(...(await this.loadRegionalForms(entries)).filter((entry) => !knownEntries.has(entry.name)));
      entries.sort((a, b) => a.entry_number - b.entry_number);
      await this.loadPokemon(entries, (batch) => {
        if (requestId === this.requestId) this.pokemonList.update((items) => [...items, ...batch]);
      }, signal);
    } catch {
      if (requestId === this.requestId) {
        try {
          const entries = Array.from({ length: 1025 }, (_, index) => ({ entry_number: index + 1, name: String(index + 1) }));
          entries.push(...await this.loadRegionalForms(entries));
          if (requestId === this.requestId) {
            await this.loadPokemon(entries, (batch) => {
              if (requestId === this.requestId) this.pokemonList.update((items) => [...items, ...batch]);
            }, signal);
          }
        } catch {
          if (requestId === this.requestId) {
            this.loadError.set('Nie udało się wczytać listy Pokémonów. Sprawdź połączenie i spróbuj ponownie.');
          }
        }
      }
    } finally {
      if (requestId === this.requestId) this.loading.set(false);
    }
  }

  private async loadRegionalForms(
    entries: { entry_number: number; name: string }[],
    regions: string[] = REGIONAL_FORMS,
  ): Promise<{ entry_number: number; name: string }[]> {
    try {
      if (!regionalPokemonNames) {
        regionalPokemonNames = fetch('https://pokeapi.co/api/v2/pokemon?limit=20000')
          .then(async (response) => {
            if (!response.ok) throw new Error('Regional Pokémon unavailable');
            const data: { results: { name: string }[] } = await response.json();
            return data.results.map(({ name }) => name).filter((name) => regionalFormRegion(name) !== null);
          })
          .catch((error: unknown) => {
            regionalPokemonNames = null;
            throw error;
          });
      }
      const baseDex = new Map(entries.map((entry) => [entry.name, entry.entry_number]));
      // Fallback for numeric-only lists: resolve species numbers from the national species list.
      if (entries.length && entries.every((entry) => /^\d+$/.test(entry.name))) {
        const speciesIds = await this.loadSpeciesIds();
        for (const [name, id] of speciesIds) if (id && !baseDex.has(name)) baseDex.set(name, id);
      }
      const regionalEntries = (await regionalPokemonNames)
        .filter((name) => {
          const region = regionalFormRegion(name);
          return region !== null && regions.includes(region);
        })
        .map((name) => {
          const base = regionalFormBase(name);
          const dexNumber = base ? baseDex.get(base) : undefined;
          return dexNumber ? { entry_number: dexNumber, name } : null;
        });
      return regionalEntries.filter((entry): entry is { entry_number: number; name: string } => entry !== null);
    } catch {
      return [];
    }
  }

  private async loadSpeciesIds(): Promise<Map<string, number>> {
    if (!pokemonSpeciesIds) {
      pokemonSpeciesIds = fetch('https://pokeapi.co/api/v2/pokemon-species?limit=2000')
        .then(async (response) => {
          if (!response.ok) throw new Error('Pokémon species unavailable');
          const data: { results: { name: string; url: string }[] } = await response.json();
          return new Map(data.results.map((species) => [species.name, Number(species.url.match(/pokemon-species\/(\d+)/)?.[1]) || 0]));
        })
        .catch((error: unknown) => {
          pokemonSpeciesIds = null;
          throw error;
        });
    }
    return pokemonSpeciesIds;
  }

  backToRegions(): void {
    this.cancelLoad();
    this.detailOpen.set(false);
    this.homeSelectedPokemon.set(null);
    this.initialPokemon.set(null);
    this.recentListOnly.set(false);
    this.loading.set(false);
    this.loadError.set(null);
    this.activeSection.set('home');
    this.favoritesOnly.set(false);
    this.selectedGame.set(null);
    this.pokemonList.set([]);
  }

  selectHome(): void {
    this.backToRegions();
  }

  setTheme(theme: 't' | 'o'): void {
    this.theme.set(theme);
    this.applyTheme(theme);
    try {
      localStorage.setItem('pokedex-theme', theme);
    } catch {
      // Keep the chosen theme for this session when storage is unavailable.
    }
  }

  private applyTheme(theme: 't' | 'o'): void {
    document.documentElement.dataset['theme'] = theme;
  }

  private readTheme(): 't' | 'o' {
    try {
      // "k" was the old name of the editorial theme; keep saved preferences working.
      const stored = localStorage.getItem('pokedex-theme');
      return stored === 't' ? 't' : 'o';
    } catch {
      return 'o';
    }
  }

  private readFavorites(): string[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem('pokedex-favorite-ids') ?? '[]');
      return Array.isArray(data)
        ? data.filter((value): value is string => typeof value === 'string' && /^\d+$/.test(value))
        : [];
    } catch {
      return [];
    }
  }

  private readRecentPokemon(): PokemonEntry[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem('pokedex-recent') ?? '[]');
      if (!Array.isArray(data)) return [];
      return data.filter((item): item is PokemonEntry =>
        !!item && typeof item === 'object' && typeof item.dex === 'string' &&
        typeof item.name === 'string' && typeof item.sprite === 'string' &&
        Array.isArray(item.types) && Array.isArray(item.abilities) &&
        ['hp', 'atk', 'def', 'spAtk', 'spDef', 'spd'].every((key) => typeof item[key] === 'number'),
      ).slice(0, 20);
    } catch {
      return [];
    }
  }

  private persistHistory(history: PokemonEntry[]): void {
    try {
      localStorage.setItem('pokedex-recent', JSON.stringify(history));
    } catch {
      // Keep the history available for this session if browser storage is unavailable.
    }
  }

  private async loadMissingEvYield(pokemon: PokemonEntry): Promise<void> {
    const id = this.pokemonId(pokemon);
    const cached = pokemonCache.get(id);
    if (cached?.evYield) {
      this.applyEvYield(pokemon, cached.evYield);
      return;
    }
    try {
      const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
      if (!response.ok) return;
      const details: PokemonApi = await response.json();
      this.applyEvYield(pokemon, this.evYieldFrom(details.stats));
    } catch {
      // Saved Pokémon details remain usable if the API is unavailable.
    }
  }

  private applyEvYield(pokemon: PokemonEntry, evYield: { stat: string; amount: number }[]): void {
    const enriched = { ...pokemon, evYield };
    const id = this.pokemonId(pokemon);
    const history = this.recentPokemon().map((item) => this.pokemonId(item) === id ? enriched : item);
    this.recentPokemon.set(history);
    const selected = this.homeSelectedPokemon();
    if (selected && this.pokemonId(selected) === id) this.homeSelectedPokemon.set(enriched);
    if (this.recentListOnly()) this.pokemonList.set(history);
    this.persistHistory(history);
  }

  private evYieldFrom(stats: PokemonApi['stats']): { stat: string; amount: number }[] {
    return stats.filter((item) => item.effort > 0)
      .map((item) => ({ stat: item.stat.name, amount: item.effort }));
  }

  private buildRegions(): RegionGroup[] {
    const region = (
      name: string,
      bg: string,
      starters: number[],
      games: [string, string, string, boolean][],
    ): RegionGroup => ({
      name,
      headerBg: bg,
      starters: starters.map((id) => spriteUrl(id)),
      games: games.map(([id, label, gradient, hasAbilities]) => ({
        id,
        label,
        gradient,
        textColor: '#000',
        hasAbilities,
      })),
    });

    return [
      region(
        'Kanto',
        '#a6cc70',
        [1, 4, 7],
        [
          ['red-blue', 'Red & Blue', 'linear-gradient(115deg,#d82c18 49.5%,#1c45e8 50.5%)', false],
          ['yellow', 'Yellow', '#ffe45c', false],
          [
            'frlg',
            'FireRed & LeafGreen',
            'linear-gradient(115deg,#f05010 49.5%,#78c818 50.5%)',
            true,
          ],
          [
            'lets-go',
            "Let's Go, Pikachu! & Let's Go, Eevee!",
            'linear-gradient(115deg,#ffe45c 49.5%,#f59bd2 50.5%)',
            false,
          ],
        ],
      ),
      region(
        'Johto',
        '#f2e6a0',
        [152, 155, 158],
        [
          [
            'gold-silver',
            'Gold & Silver',
            'linear-gradient(115deg,#d8a018 49.5%,#b8b8c0 50.5%)',
            false,
          ],
          ['crystal', 'Crystal', 'linear-gradient(115deg,#79d7df 49.5%,#c2dff7 50.5%)', false],
          [
            'hgss',
            'HeartGold & SoulSilver',
            'linear-gradient(115deg,#efc33a 49.5%,#ead17a 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Hoenn',
        '#bce4ef',
        [252, 255, 258],
        [
          [
            'ruby-sapphire',
            'Ruby & Sapphire',
            'linear-gradient(115deg,#aa1f37 49.5%,#1657c4 50.5%)',
            false,
          ],
          ['emerald', 'Emerald', 'linear-gradient(115deg,#09644a 49.5%,#19a86b 50.5%)', true],
          [
            'omega-ruby-alpha-sapphire',
            'Omega Ruby & Alpha Sapphire',
            'linear-gradient(115deg,#e63232 49.5%,#2e72ca 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Sinnoh',
        '#d8b6e7',
        [387, 390, 393],
        [
          [
            'diamond-pearl',
            'Diamond & Pearl',
            'linear-gradient(115deg,#cbd0db 49.5%,#ee75d1 50.5%)',
            false,
          ],
          ['platinum', 'Platinum', 'linear-gradient(115deg,#e5e7dc 49.5%,#9a9da3 50.5%)', true],
          [
            'brilliant-diamond-shining-pearl',
            'Brilliant Diamond & Shining Pearl',
            'linear-gradient(115deg,#5eb8df 49.5%,#ec72ba 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Unova',
        '#bfe0ef',
        [495, 498, 501],
        [
          [
            'black-white',
            'Black & White',
            'linear-gradient(115deg,#303030 49.5%,#f3f3f3 50.5%)',
            true,
          ],
          [
            'black-2-white-2',
            'Black 2 & White 2',
            'linear-gradient(115deg,#1719c6 49.5%,#1c1c1c 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Kalos',
        '#eda4b8',
        [650, 653, 656],
        [
          [
            'x-y-central',
            'X & Y (Central)',
            'linear-gradient(115deg,#1768bd 49.5%,#dc3d75 50.5%)',
            true,
          ],
          [
            'x-y-coastal',
            'X & Y (Coastal)',
            'linear-gradient(115deg,#1768bd 49.5%,#dc3d75 50.5%)',
            true,
          ],
          [
            'x-y-mountain',
            'X & Y (Mountain)',
            'linear-gradient(115deg,#1768bd 49.5%,#dc3d75 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Alola',
        '#edaaaa',
        [722, 725, 728],
        [
          ['sun-moon', 'Sun & Moon', 'linear-gradient(115deg,#f39a37 49.5%,#40b4cb 50.5%)', true],
          [
            'ultra-sun-ultra-moon',
            'Ultra Sun & Ultra Moon',
            'linear-gradient(115deg,#f2a23a 49.5%,#f4e066 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Galar',
        '#c8a9e6',
        [810, 813, 816],
        [
          [
            'sword-shield',
            'Sword & Shield',
            'linear-gradient(115deg,#1678c9 49.5%,#b52d78 50.5%)',
            true,
          ],
          [
            'isle-of-armor',
            'The Isle of Armor',
            'linear-gradient(115deg,#14966b 49.5%,#2dd39c 50.5%)',
            true,
          ],
          [
            'crown-tundra',
            'The Crown Tundra',
            'linear-gradient(115deg,#087d51 49.5%,#30af82 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Hisui',
        '#82a9b4',
        [722, 155, 501],
        [
          [
            'legends-arceus',
            'Legends: Arceus',
            'linear-gradient(115deg,#174b9a 49.5%,#4c8fb7 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Paldea',
        '#f1c94a',
        [906, 909, 912],
        [
          [
            'scarlet-violet',
            'Scarlet & Violet',
            'linear-gradient(115deg,#da3434 49.5%,#7438c5 50.5%)',
            true,
          ],
          [
            'teal-mask',
            'The Teal Mask (Kitakami)',
            'linear-gradient(115deg,#0b9b87 49.5%,#29bd99 50.5%)',
            true,
          ],
          [
            'indigo-disk',
            'The Indigo Disk (Blueberry)',
            'linear-gradient(115deg,#1b3f85 49.5%,#236eb1 50.5%)',
            true,
          ],
        ],
      ),
      region(
        'Lumiose City',
        '#9ed1ef',
        [152, 498, 158],
        [
          ['legends-z-a', 'Legends: Z-A', '#a84dc7', true],
          [
            'mega-evolution',
            'Mega Evolution',
            'linear-gradient(115deg,#2b9bd8 49.5%,#8a8a8a 50.5%)',
            true,
          ],
        ],
      ),
    ];
  }

  private async loadPokedexEntries(
    gameId: string,
    signal?: AbortSignal,
  ): Promise<{ entry_number: number; name: string }[]> {
    const config = GAME_DEX[gameId];
    if (!config) throw new Error('Unknown Pokédex');
    if (signal?.aborted) throw new Error('Request cancelled');
    // Reopening the same game should not hit the network again for its entry list.
    // The copy keeps callers from changing the cached list.
    const cachedEntries = pokedexEntriesCache.get(gameId);
    if (cachedEntries) return [...cachedEntries];

    for (const slug of config.slugs) {
      const data = await this.fetchJson<{ pokemon_entries: PokedexEntry[] }>(
        `https://pokeapi.co/api/v2/pokedex/${slug}`,
        signal,
      );
      if (signal?.aborted) throw new Error('Request cancelled');
      if (!data) continue;
      const entries = data.pokemon_entries
        .map((entry) => ({ entry_number: entry.entry_number, name: entry.pokemon_species.name }))
        .sort((a, b) => a.entry_number - b.entry_number);
      if (config.forms?.length) entries.push(...await this.loadRegionalForms(entries, config.forms));
      const sorted = entries.sort((a, b) => a.entry_number - b.entry_number);
      pokedexEntriesCache.set(gameId, sorted);
      return [...sorted];
    }
    throw new Error('PokeAPI Pokédex unavailable');
  }

  private async loadPokemon(
    entries: { entry_number: number; name: string }[],
    onBatch?: (pokemon: PokemonEntry[]) => void,
    signal?: AbortSignal,
  ): Promise<PokemonEntry[]> {
    const result: PokemonEntry[] = [];
    let loaded = 0;
    for (let i = 0; i < entries.length; i += 48) {
      if (signal?.aborted) break;
      const batch = entries.slice(i, i + 48);
      const details = (
        await Promise.all(
          batch.map(async (entry) => {
            if (signal?.aborted) return null;
            const cacheKey = entry.name.toLowerCase();
            const cached = pokemonCache.get(cacheKey);
            if (cached) {
              loaded++;
              // Ulubione podają id formy (>= 10000); jej licznik to numer gatunku, nie id formy.
              return { ...cached, dex: cachedEntryDex(entry.entry_number, cached) };
            }
            const data = await this.fetchPokemon(entry.name, signal);
            if (!data) return null;
            const pokemon = this.toPokemonEntry(entry.entry_number, data);
            pokemonCache.set(cacheKey, pokemon);
            // Store under the canonical name and numeric id too: favorites fetch by id and
            // cross-game lists use species names, so one response can serve both views.
            pokemonCache.set(String(data.id), pokemon);
            pokemonCache.set(data.name.toLowerCase(), pokemon);
            loaded++;
            return pokemon;
          }),
        )
      ).filter((pokemon): pokemon is PokemonEntry => pokemon !== null);
      if (signal?.aborted) break;
      result.push(...details);
      if (details.length) onBatch?.(details);
    }
    // A single unavailable sprite must not discard the whole Pokédex; only fail when nothing loaded.
    if (!loaded && entries.length && !signal?.aborted) throw new Error('Pokemon unavailable');
    return result;
  }

  private async fetchPokemon(name: string, signal?: AbortSignal): Promise<PokemonApi | null> {
    if (signal?.aborted) return null;
    const direct = await this.fetchJson<PokemonApi>(
      `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(name)}`,
      signal,
    );
    if (direct) return direct;
    if (signal?.aborted) return null;
    // Some species have no default Pokémon endpoint (deoxys, wormadam…), so use their species variety.
    const species = await this.fetchJson<{ varieties?: { pokemon: { name: string }; is_default: boolean }[] }>(
      `https://pokeapi.co/api/v2/pokemon-species/${encodeURIComponent(name)}`,
      signal,
    );
    if (signal?.aborted) return null;
    const variety = species?.varieties?.find((item) => item.is_default) ?? species?.varieties?.[0];
    if (!variety) return null;
    return this.fetchJson<PokemonApi>(
      `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(variety.pokemon.name)}`,
      signal,
    );
  }

  private async fetchJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal?.aborted) return null;
      try {
        const response = await fetch(url, signal ? { signal } : undefined);
        if (response.ok) return (await response.json()) as T;
        if (response.status === 400 || response.status === 404) return null;
      } catch {
        if (signal?.aborted) return null;
        // Retry transient network failures below.
      }
    }
    return null;
  }

  private toPokemonEntry(dex: number, pokemon: PokemonApi): PokemonEntry {
    const stat = (name: string) =>
      pokemon.stats.find((item) => item.stat.name === name)?.base_stat ?? 0;
    // Alternate forms (Mega, regional, Gigantamax…) use ids from 10000 up, but the
    // Pokédex shows the species number of the Pokémon they belong to.
    const speciesId = speciesIdFromUrl(pokemon.species?.url);
    const dexNumber = dex >= 10000 ? speciesId ?? dex : dex;
    return {
      dex: dexLabel(dexNumber),
      speciesId: speciesId ?? undefined,
      sprite: spriteUrl(pokemon.id),
      spriteId: String(pokemon.id),
      name: pokemonDisplayName(pokemon.name),
      slug: pokemon.name,
      types: pokemon.types.map((item) => formatResource(item.type.name)),
      abilities: pokemon.abilities.map((item) =>
        formatResource(item.ability.name) + (item.is_hidden ? ' (ukryta)' : ''),
      ),
      hp: stat('hp'),
      atk: stat('attack'),
      def: stat('defense'),
      spAtk: stat('special-attack'),
      spDef: stat('special-defense'),
      spd: stat('speed'),
      evYield: this.evYieldFrom(pokemon.stats),
    };
  }
}
