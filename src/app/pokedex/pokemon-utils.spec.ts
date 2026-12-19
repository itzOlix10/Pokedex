import {
  FALLBACK_SPRITE,
  cachedEntryDex,
  dexLabel,
  formatResource,
  pokemonDisplayName,
  pokemonIdFromSprite,
  pokemonSlug,
  regionalFormBase,
  regionalFormRegion,
  speciesIdFromUrl,
  spriteUrl,
  useFallbackSprite,
} from './pokemon-utils';

describe('pokemon-utils', () => {
  it('pads dex numbers to three digits', () => {
    expect(dexLabel(1)).toBe('#001');
    expect(dexLabel(1025)).toBe('#1025');
  });

  it('uses regional dex numbers for lists and species numbers for cached favorites', () => {
    const cachedForm = { dex: '#015', speciesId: 19 };
    expect(cachedEntryDex(15, cachedForm)).toBe('#015');
    expect(cachedEntryDex(10091, cachedForm)).toBe('#019');
    expect(cachedEntryDex(25, { dex: '#025' })).toBe('#025');
    expect(cachedEntryDex(10091, { dex: '#019' })).toBe('#019');
  });

  it('reads species numbers and rejects unexpected URLs', () => {
    expect(speciesIdFromUrl('https://pokeapi.co/api/v2/pokemon-species/26/')).toBe(26);
    expect(speciesIdFromUrl('https://pokeapi.co/api/v2/pokemon-species/26')).toBe(26);
    expect(speciesIdFromUrl(undefined)).toBeNull();
    expect(speciesIdFromUrl('https://example.test/nothing')).toBeNull();
  });

  it('extracts the sprite id and falls back to the given value', () => {
    const base = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
    expect(pokemonIdFromSprite(`${base}/25.png`, '#001')).toBe('25');
    expect(pokemonIdFromSprite(`${base}/10100.png`, '#001')).toBe('10100');
    expect(pokemonIdFromSprite('data:image/svg+xml,%3Csvg', '#025')).toBe('#025');
  });

  it('formats API slugs for display', () => {
    expect(formatResource('special-attack')).toBe('Special Attack');
    expect(pokemonDisplayName('raichu-alola')).toBe('Raichu (Alola)');
    expect(pokemonDisplayName('tauros-paldea-combat-breed')).toBe('Tauros (Paldea Combat Breed)');
    expect(pokemonDisplayName('charizard-gmax')).toBe('Charizard (Gigantamax)');
    expect(pokemonDisplayName('charizard-mega-x')).toBe('Charizard (Mega X)');
    expect(pokemonDisplayName('tapu-koko')).toBe('Tapu Koko');
    expect(pokemonDisplayName('mr-mime')).toBe('Mr Mime');
  });

  it('separates regional forms from cosmetic and battle-only forms', () => {
    expect(regionalFormRegion('raichu-alola')).toBe('alola');
    expect(regionalFormRegion('tauros-paldea-combat-breed')).toBe('paldea');
    expect(regionalFormBase('tauros-paldea-combat-breed')).toBe('tauros');
    expect(regionalFormRegion('pikachu-alola-cap')).toBeNull();
    expect(regionalFormRegion('raticate-totem-alola')).toBeNull();
    expect(regionalFormRegion('darmanitan-galar-zen')).toBeNull();
    expect(regionalFormRegion('raichu-mega-y')).toBeNull();
  });

  it('builds shareable slugs', () => {
    expect(pokemonSlug({ name: 'Raichu (Alola)', slug: 'raichu-alola' })).toBe('raichu-alola');
    expect(pokemonSlug({ name: 'Mr. Mime' })).toBe('mr-mime');
  });

  it('builds sprite URLs from numeric ids', () => {
    expect(spriteUrl(25)).toContain('/sprites/pokemon/25.png');
  });

  it('applies the fallback sprite again after an image gets a new broken URL', () => {
    const image = document.createElement('img');
    image.src = 'https://example.test/missing.png';
    const event = { target: image } as unknown as Event;
    useFallbackSprite(event);
    expect(image.src).toBe(FALLBACK_SPRITE);
    // Toggling shiny can change src on the same element; a later failure must show the fallback again.
    image.src = 'https://example.test/regular-also-missing.png';
    useFallbackSprite(event);
    expect(image.src).toBe(FALLBACK_SPRITE);
    // An error on the fallback itself must not loop.
    image.dataset['fallback'] = '';
    useFallbackSprite(event);
    expect(image.src).toBe(FALLBACK_SPRITE);
  });
});
