import { isAvailableInVersion, versionFilterForGame } from './version-exclusives';

describe('version exclusives', () => {
  it('exposes Sword and Shield options for the Galar games', () => {
    const config = versionFilterForGame('sword-shield');
    expect(config?.options.map((option) => option.label)).toEqual(['Sword', 'Shield']);
    expect(versionFilterForGame('national')).toBeNull();
  });

  it('filters Sword and Shield exclusives while keeping shared Pokémon', () => {
    const deino = { slug: 'deino', name: 'Deino' };
    const larvitar = { slug: 'larvitar', name: 'Larvitar' };
    const pikachu = { slug: 'pikachu', name: 'Pikachu' };
    const appletun = { slug: 'appletun', name: 'Appletun' };
    const flapple = { slug: 'flapple', name: 'Flapple' };
    expect(isAvailableInVersion('sword-shield', 'sword', deino)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'sword', larvitar)).toBe(false);
    expect(isAvailableInVersion('sword-shield', 'shield', larvitar)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'shield', deino)).toBe(false);
    expect(isAvailableInVersion('sword-shield', 'sword', pikachu)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'shield', pikachu)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'sword', flapple)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'sword', appletun)).toBe(false);
    expect(isAvailableInVersion('sword-shield', 'shield', appletun)).toBe(true);
    expect(isAvailableInVersion('sword-shield', 'shield', flapple)).toBe(false);
  });

  it('applies a species rule to regional forms', () => {
    const galarPonyta = { slug: 'ponyta-galar', name: 'Ponyta (Galar)' };
    expect(isAvailableInVersion('sword-shield', 'sword', galarPonyta)).toBe(false);
    expect(isAvailableInVersion('sword-shield', 'shield', galarPonyta)).toBe(true);
  });

  it('handles form-specific exclusives', () => {
    const blaze = { slug: 'tauros-paldea-blaze-breed', name: 'Tauros (Paldea Blaze Breed)' };
    const aqua = { slug: 'tauros-paldea-aqua-breed', name: 'Tauros (Paldea Aqua Breed)' };
    const combat = { slug: 'tauros-paldea-combat-breed', name: 'Tauros (Paldea Combat Breed)' };
    expect(isAvailableInVersion('scarlet-violet', 'scarlet', blaze)).toBe(true);
    expect(isAvailableInVersion('scarlet-violet', 'violet', blaze)).toBe(false);
    expect(isAvailableInVersion('scarlet-violet', 'violet', aqua)).toBe(true);
    expect(isAvailableInVersion('scarlet-violet', 'scarlet', aqua)).toBe(false);
    expect(isAvailableInVersion('scarlet-violet', 'violet', combat)).toBe(true);
  });

  it('uses separate DLC rules', () => {
    const rolycoly = { slug: 'rolycoly', name: 'Rolycoly' };
    expect(isAvailableInVersion('sword-shield', 'sword', rolycoly)).toBe(true);
    expect(isAvailableInVersion('crown-tundra', 'sword', rolycoly)).toBe(false);
    const vulpix = { slug: 'vulpix', name: 'Vulpix' };
    expect(isAvailableInVersion('teal-mask', 'scarlet', vulpix)).toBe(true);
    expect(isAvailableInVersion('teal-mask', 'violet', vulpix)).toBe(true);
    expect(isAvailableInVersion('indigo-disk', 'scarlet', vulpix)).toBe(true);
    expect(isAvailableInVersion('indigo-disk', 'violet', vulpix)).toBe(false);
  });
});
