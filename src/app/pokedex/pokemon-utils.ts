export const POKEMON_SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/** Inline Pokéball drawing used when a sprite URL fails to load. */
export const FALLBACK_SPRITE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Ccircle cx='48' cy='48' r='33' fill='none' stroke='%23565f6d' stroke-width='5'/%3E%3Cpath d='M15 48h66' stroke='%23565f6d' stroke-width='5'/%3E%3Ccircle cx='48' cy='48' r='10' fill='none' stroke='%23565f6d' stroke-width='5'/%3E%3C/svg%3E";

const REGIONAL_FORM_REGIONS = ['alola', 'galar', 'hisui', 'paldea'] as const;

/** Regions that have regional Pokémon forms. */
export type RegionalFormRegion = (typeof REGIONAL_FORM_REGIONS)[number];

/** Form tokens that are not regional variants: cosmetic caps, battle-only Zen forms and totem sizes. */
const NON_REGIONAL_FORM_TOKENS = new Set(['cap', 'totem', 'zen']);

export function spriteUrl(id: number | string): string {
  return `${POKEMON_SPRITE_BASE}/${id}.png`;
}

export function shinySpriteUrl(id: number | string): string {
  return `${POKEMON_SPRITE_BASE}/shiny/${id}.png`;
}

export function dexLabel(number: number): string {
  return `#${String(number).padStart(3, '0')}`;
}

/**
 * Dex label for a cached entry. Favorites use form ids (>= 10000), so they need the
 * species number instead of the regional dex number stored with the cached card.
 */
export function cachedEntryDex(entryNumber: number, cached: { dex: string; speciesId?: number }): string {
  if (entryNumber < 10000) return dexLabel(entryNumber);
  return cached.speciesId ? dexLabel(cached.speciesId) : cached.dex;
}

/** Species number carried by a `pokemon-species` URL, or null when the URL is not shaped as expected. */
export function speciesIdFromUrl(url: string | null | undefined): number | null {
  const match = url?.match(/pokemon-species\/(\d+)\/?$/);
  return match ? Number(match[1]) : null;
}

/** Id used by the sprite CDN. Alternate forms keep their own id above 10000. */
export function pokemonIdFromSprite(sprite: string, fallback: string): string {
  return sprite.match(/\/pokemon\/(\d+)(?:\.png)?(?:[?#].*)?$/)?.[1] ?? fallback;
}

/** `special-attack` -> `Special Attack`, `raichu-alola` -> `Raichu (Alola)`. */
export function formatResource(name: string): string {
  return name
    .replaceAll('-', ' ')
    .replace(/(^|[\s(])\w/g, (letter) => letter.toUpperCase());
}

/**
 * Returns the region of a regional form (`raichu-alola` -> `alola`).
 * Cosmetic caps (`pikachu-alola-cap`), battle-only Zen forms (`darmanitan-galar-zen`)
 * and totem forms (`raticate-totem-alola`) are not regional variants and return null.
 */
export function regionalFormRegion(apiName: string): RegionalFormRegion | null {
  const tokens = apiName.split('-');
  if (tokens.some((token) => NON_REGIONAL_FORM_TOKENS.has(token))) return null;
  return REGIONAL_FORM_REGIONS.find((region) => tokens.includes(region)) ?? null;
}

/** Species slug for a regional form (`tauros-paldea-combat-breed` -> `tauros`). */
export function regionalFormBase(apiName: string): string | null {
  const region = regionalFormRegion(apiName);
  if (!region) return null;
  const index = apiName.lastIndexOf(`-${region}`);
  return index > 0 ? apiName.slice(0, index) : null;
}

/** Display name for a Pokémon API slug, keeping form suffixes in brackets. */
export function pokemonDisplayName(apiName: string): string {
  if (apiName.endsWith('-gmax')) {
    return `${formatResource(apiName.slice(0, -'-gmax'.length))} (Gigantamax)`;
  }
  const mega = apiName.match(/^(.*)-mega(?:-(.*))?$/);
  if (mega) {
    return `${formatResource(mega[1])} (Mega${mega[2] ? ` ${formatResource(mega[2])}` : ''})`;
  }
  const region = regionalFormRegion(apiName);
  const base = regionalFormBase(apiName);
  if (region && base) {
    const suffix = apiName.slice(base.length + region.length + 2);
    return `${formatResource(base)} (${formatResource(suffix ? `${region}-${suffix}` : region)})`;
  }
  return formatResource(apiName);
}

export function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function pokemonSlug(pokemon: { slug?: string; name: string }): string {
  return pokemon.slug || slugifyName(pokemon.name);
}

/** Swaps a broken sprite for the inline placeholder. */
export function useFallbackSprite(event: Event): void {
  const image = event.target as HTMLImageElement | null;
  // Check the current source, not only the flag: the same image element can get a new
  // URL later (for example after toggling shiny) and fail again.
  if (!image || image.src.startsWith('data:image/svg+xml')) return;
  image.dataset['fallback'] = 'true';
  image.src = FALLBACK_SPRITE;
}
