import { PokemonEntry } from './pokedex.model';

export interface VersionOption {
  value: string;
  label: string;
}

export interface VersionFilterConfig {
  options: VersionOption[];
  /** API slug (or species slug) -> the version where the Pokémon is exclusive. */
  exclusiveTo: Record<string, string>;
}

/** Converts a display name from an exclusivity list to a PokeAPI slug. */
function pokemonKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[.'’]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Builds a two-version filter. Names listed here are hidden when the other
 * version is chosen; everything else stays visible in both versions.
 * The first list belongs to `first`, the second list to `second`.
 */
function pair(
  first: VersionOption,
  firstExclusive: string[],
  second: VersionOption,
  secondExclusive: string[],
): VersionFilterConfig {
  const exclusiveTo: Record<string, string> = {};
  for (const name of firstExclusive) exclusiveTo[pokemonKey(name)] = first.value;
  for (const name of secondExclusive) exclusiveTo[pokemonKey(name)] = second.value;
  return { options: [first, second], exclusiveTo };
}

const RED: VersionOption = { value: 'red', label: 'Red' };
const BLUE: VersionOption = { value: 'blue', label: 'Blue' };
const GOLD: VersionOption = { value: 'gold', label: 'Gold' };
const SILVER: VersionOption = { value: 'silver', label: 'Silver' };
const FIRERED: VersionOption = { value: 'firered', label: 'FireRed' };
const LEAFGREEN: VersionOption = { value: 'leafgreen', label: 'LeafGreen' };
const HEARTGOLD: VersionOption = { value: 'heartgold', label: 'HeartGold' };
const SOULSILVER: VersionOption = { value: 'soulsilver', label: 'SoulSilver' };
const RUBY: VersionOption = { value: 'ruby', label: 'Ruby' };
const SAPPHIRE: VersionOption = { value: 'sapphire', label: 'Sapphire' };
const OMEGA_RUBY: VersionOption = { value: 'omega-ruby', label: 'Omega Ruby' };
const ALPHA_SAPPHIRE: VersionOption = { value: 'alpha-sapphire', label: 'Alpha Sapphire' };
const DIAMOND: VersionOption = { value: 'diamond', label: 'Diamond' };
const PEARL: VersionOption = { value: 'pearl', label: 'Pearl' };
const BRILLIANT_DIAMOND: VersionOption = { value: 'brilliant-diamond', label: 'Brilliant Diamond' };
const SHINING_PEARL: VersionOption = { value: 'shining-pearl', label: 'Shining Pearl' };
const BLACK: VersionOption = { value: 'black', label: 'Black' };
const WHITE: VersionOption = { value: 'white', label: 'White' };
const BLACK_2: VersionOption = { value: 'black-2', label: 'Black 2' };
const WHITE_2: VersionOption = { value: 'white-2', label: 'White 2' };
const X: VersionOption = { value: 'x', label: 'X' };
const Y: VersionOption = { value: 'y', label: 'Y' };
const SUN: VersionOption = { value: 'sun', label: 'Sun' };
const MOON: VersionOption = { value: 'moon', label: 'Moon' };
const ULTRA_SUN: VersionOption = { value: 'ultra-sun', label: 'Ultra Sun' };
const ULTRA_MOON: VersionOption = { value: 'ultra-moon', label: 'Ultra Moon' };
const LETS_GO_PIKACHU: VersionOption = { value: 'lets-go-pikachu', label: "Let's Go, Pikachu!" };
const LETS_GO_EEVEE: VersionOption = { value: 'lets-go-eevee', label: "Let's Go, Eevee!" };
const SWORD: VersionOption = { value: 'sword', label: 'Sword' };
const SHIELD: VersionOption = { value: 'shield', label: 'Shield' };
const SCARLET: VersionOption = { value: 'scarlet', label: 'Scarlet' };
const VIOLET: VersionOption = { value: 'violet', label: 'Violet' };

const XY_CONFIG = pair(
  X,
  [
    'Staryu', 'Starmie', 'Pinsir', 'Houndour', 'Houndoom', 'Poochyena', 'Mightyena',
    'Aron', 'Lairon', 'Aggron', 'Lileep', 'Cradily', 'Anorith', 'Armaldo',
    'Sawk', 'Swirlix', 'Slurpuff', 'Clauncher', 'Clawitzer', 'Xerneas',
  ],
  Y,
  [
    'Shellder', 'Cloyster', 'Omanyte', 'Omastar', 'Kabuto', 'Kabutops', 'Heracross',
    'Larvitar', 'Pupitar', 'Tyranitar', 'Electrike', 'Manectric', 'Purrloin', 'Liepard',
    'Throh', 'Spritzee', 'Aromatisse', 'Skrelp', 'Dragalge', 'Yveltal',
  ],
);

const SWORD_SHIELD_BASE = pair(
  SWORD,
  [
    "Farfetch'd", 'Seedot', 'Nuzleaf', 'Shiftry', 'Mawile', 'Solrock', 'Darumaka', 'Darmanitan',
    'Scraggy', 'Scrafty', 'Gothita', 'Gothorita', 'Gothitelle', 'Rufflet', 'Braviary', 'Deino', 'Zweilous',
    'Hydreigon', 'Swirlix', 'Slurpuff', 'Passimian', 'Turtonator', 'Jangmo-o', 'Hakamo-o',
    'Kommo-o', 'Flapple', "Sirfetch'd", 'Stonjourner', 'Zacian', 'Sawk', 'Escavalier',
  ],
  SHIELD,
  [
    'Ponyta', 'Rapidash', 'Corsola', 'Larvitar', 'Pupitar', 'Tyranitar', 'Lotad', 'Lombre',
    'Ludicolo', 'Sableye', 'Lunatone', 'Croagunk', 'Toxicroak', 'Solosis', 'Duosion', 'Reuniclus',
    'Accelgor', 'Vullaby', 'Mandibuzz', 'Spritzee', 'Aromatisse', 'Appletun', 'Goomy', 'Sliggoo', 'Goodra',
    'Oranguru', 'Drampa', 'Cursola', 'Eiscue', 'Zamazenta', 'Throh',
  ],
);

const ISLE_OF_ARMOR = pair(
  SWORD,
  [
    'Pinsir', 'Scraggy', 'Scrafty', 'Rufflet', 'Braviary', 'Clauncher', 'Clawitzer',
    'Jangmo-o', 'Hakamo-o', 'Kommo-o', 'Flapple',
  ],
  SHIELD,
  [
    'Heracross', 'Croagunk', 'Toxicroak', 'Vullaby', 'Mandibuzz', 'Skrelp', 'Dragalge',
    'Goomy', 'Sliggoo', 'Goodra', 'Appletun',
  ],
);

const CROWN_TUNDRA = pair(
  SWORD,
  [
    'Omanyte', 'Omastar', 'Mawile', 'Baltoy', 'Bagon', 'Shelgon', 'Salamence',
    'Darumaka', 'Darmanitan', 'Gothita', 'Gothorita', 'Gothitelle', 'Cubchoo',
    'Deino', 'Zweilous', 'Hydreigon', 'Stonjourner',
  ],
  SHIELD,
  [
    'Ponyta', 'Rapidash', 'Kabuto', 'Kabutops', 'Larvitar', 'Pupitar', 'Tyranitar', 'Sableye',
    'Gible', 'Gabite', 'Garchomp', 'Solosis', 'Duosion', 'Reuniclus', 'Rolycoly', 'Eiscue',
  ],
);

const SCARLET_VIOLET_BASE = pair(
  SCARLET,
  [
    'Tauros-paldea-blaze-breed', 'Larvitar', 'Pupitar', 'Tyranitar', 'Drifloon', 'Drifblim',
    'Stunky', 'Skuntank', 'Deino', 'Zweilous', 'Hydreigon', 'Skrelp', 'Dragalge', 'Oranguru',
    'Stonjourner', 'Armarouge', 'Great Tusk', 'Scream Tail', 'Brute Bonnet', 'Flutter Mane',
    'Slither Wing', 'Sandy Shocks', 'Roaring Moon', 'Koraidon', 'Walking Wake', 'Gouging Fire',
    'Raging Bolt',
  ],
  VIOLET,
  [
    'Tauros-paldea-aqua-breed', 'Bagon', 'Shelgon', 'Salamence', 'Misdreavus', 'Mismagius',
    'Gulpin', 'Swalot', 'Clauncher', 'Clawitzer', 'Passimian', 'Dreepy', 'Drakloak', 'Dragapult',
    'Eiscue', 'Ceruledge', 'Iron Treads', 'Iron Bundle', 'Iron Hands', 'Iron Jugulis', 'Iron Moth',
    'Iron Thorns', 'Iron Valiant', 'Miraidon', 'Iron Leaves', 'Iron Boulder', 'Iron Crown',
  ],
);

/** Exclusives from the Sword/Shield base game are checked separately from each DLC dex. */
const VERSION_FILTERS: Record<string, VersionFilterConfig> = {
  'red-blue': pair(
    RED,
    [
      'Ekans', 'Arbok', 'Oddish', 'Gloom', 'Vileplume', 'Mankey', 'Primeape', 'Growlithe',
      'Arcanine', 'Scyther', 'Electabuzz',
    ],
    BLUE,
    [
      'Sandshrew', 'Sandslash', 'Vulpix', 'Ninetales', 'Meowth', 'Persian', 'Bellsprout',
      'Weepinbell', 'Victreebel', 'Magmar', 'Pinsir',
    ],
  ),
  'gold-silver': pair(
    GOLD,
    [
      'Caterpie', 'Metapod', 'Butterfree', 'Sandslash', 'Mankey', 'Primeape', 'Growlithe',
      'Arcanine', 'Spinarak', 'Ariados', 'Gligar', 'Teddiursa', 'Ursaring', 'Mantine',
    ],
    SILVER,
    [
      'Weedle', 'Kakuna', 'Beedrill', 'Arbok', 'Vulpix', 'Ninetales', 'Meowth', 'Persian',
      'Ledyba', 'Ledian', 'Delibird', 'Skarmory', 'Phanpy', 'Donphan',
    ],
  ),
  frlg: pair(
    FIRERED,
    [
      'Ekans', 'Arbok', 'Oddish', 'Gloom', 'Vileplume', 'Psyduck', 'Golduck', 'Growlithe',
      'Arcanine', 'Shellder', 'Cloyster', 'Electabuzz', 'Scyther',
    ],
    LEAFGREEN,
    [
      'Sandshrew', 'Sandslash', 'Vulpix', 'Ninetales', 'Bellsprout', 'Weepinbell', 'Victreebel',
      'Slowpoke', 'Slowbro', 'Slowking', 'Staryu', 'Starmie', 'Magmar', 'Pinsir',
    ],
  ),
  'lets-go': pair(
    LETS_GO_PIKACHU,
    [
      'Sandshrew', 'Sandslash', 'Oddish', 'Gloom', 'Vileplume', 'Mankey', 'Primeape', 'Growlithe',
      'Arcanine', 'Grimer', 'Muk', 'Scyther',
    ],
    LETS_GO_EEVEE,
    [
      'Ekans', 'Arbok', 'Vulpix', 'Ninetales', 'Meowth', 'Persian', 'Bellsprout', 'Weepinbell',
      'Victreebel', 'Koffing', 'Weezing', 'Pinsir',
    ],
  ),
  hgss: pair(
    HEARTGOLD,
    [
      'Mankey', 'Primeape', 'Growlithe', 'Arcanine', 'Spinarak', 'Ariados', 'Gligar', 'Mantine',
      'Phanpy', 'Donphan', 'Sableye', 'Baltoy', 'Claydol', 'Kyogre', 'Mantyke', 'Gliscor',
    ],
    SOULSILVER,
    [
      'Vulpix', 'Ninetales', 'Meowth', 'Persian', 'Ledyba', 'Ledian', 'Teddiursa', 'Ursaring',
      'Delibird', 'Skarmory', 'Mawile', 'Gulpin', 'Swalot', 'Groudon',
    ],
  ),
  'ruby-sapphire': pair(
    RUBY,
    ['Seedot', 'Nuzleaf', 'Shiftry', 'Mawile', 'Zangoose', 'Solrock', 'Groudon'],
    SAPPHIRE,
    ['Lotad', 'Lombre', 'Ludicolo', 'Sableye', 'Seviper', 'Lunatone', 'Kyogre'],
  ),
  'omega-ruby-alpha-sapphire': pair(
    OMEGA_RUBY,
    [
      'Kabuto', 'Kabutops', 'Ho-Oh', 'Seedot', 'Nuzleaf', 'Shiftry', 'Mawile', 'Zangoose',
      'Solrock', 'Groudon', 'Shieldon', 'Bastiodon', 'Palkia', 'Throh', 'Archen', 'Archeops',
      'Tornadus', 'Reshiram', 'Skrelp', 'Dragalge',
    ],
    ALPHA_SAPPHIRE,
    [
      'Omanyte', 'Omastar', 'Lugia', 'Lotad', 'Lombre', 'Ludicolo', 'Sableye', 'Seviper',
      'Lunatone', 'Kyogre', 'Cranidos', 'Rampardos', 'Dialga', 'Sawk', 'Tirtouga', 'Carracosta',
      'Thundurus', 'Zekrom', 'Clauncher', 'Clawitzer',
    ],
  ),
  'diamond-pearl': pair(
    DIAMOND,
    [
      'Seel', 'Dewgong', 'Scyther', 'Murkrow', 'Scizor', 'Larvitar', 'Pupitar', 'Tyranitar',
      'Poochyena', 'Mightyena', 'Aron', 'Lairon', 'Aggron', 'Kecleon', 'Cranidos', 'Rampardos',
      'Honchkrow', 'Stunky', 'Skuntank', 'Dialga',
    ],
    PEARL,
    [
      'Slowpoke', 'Slowbro', 'Pinsir', 'Slowking', 'Misdreavus', 'Houndour', 'Houndoom',
      'Stantler', 'Spheal', 'Sealeo', 'Walrein', 'Bagon', 'Shelgon', 'Salamence', 'Shieldon',
      'Bastiodon', 'Mismagius', 'Glameow', 'Purugly', 'Palkia',
    ],
  ),
  'brilliant-diamond-shining-pearl': pair(
    BRILLIANT_DIAMOND,
    [
      'Caterpie', 'Metapod', 'Butterfree', 'Ekans', 'Arbok', 'Growlithe', 'Arcanine', 'Seel',
      'Dewgong', 'Scyther', 'Electabuzz', 'Murkrow', 'Gligar', 'Scizor', 'Elekid', 'Raikou',
      'Entei', 'Suicune', 'Larvitar', 'Pupitar', 'Tyranitar', 'Ho-Oh', 'Seedot', 'Nuzleaf',
      'Shiftry', 'Mawile', 'Zangoose', 'Solrock', 'Kecleon', 'Cranidos', 'Rampardos', 'Honchkrow',
      'Stunky', 'Skuntank', 'Electivire', 'Gliscor', 'Dialga',
    ],
    SHINING_PEARL,
    [
      'Weedle', 'Kakuna', 'Beedrill', 'Sandshrew', 'Sandslash', 'Vulpix', 'Ninetales', 'Slowpoke',
      'Slowbro', 'Magmar', 'Pinsir', 'Articuno', 'Zapdos', 'Moltres', 'Slowking', 'Misdreavus',
      'Teddiursa', 'Ursaring', 'Stantler', 'Magby', 'Lugia', 'Lotad', 'Lombre', 'Ludicolo',
      'Sableye', 'Seviper', 'Lunatone', 'Bagon', 'Shelgon', 'Salamence', 'Shieldon', 'Bastiodon',
      'Mismagius', 'Glameow', 'Purugly', 'Magmortar', 'Palkia',
    ],
  ),
  'black-white': pair(
    BLACK,
    [
      'Weedle', 'Kakuna', 'Beedrill', 'Murkrow', 'Houndour', 'Houndoom', 'Shroomish', 'Breloom',
      'Plusle', 'Volbeat', 'Honchkrow', 'Cottonee', 'Whimsicott', 'Gothita', 'Gothorita',
      'Gothitelle', 'Vullaby', 'Mandibuzz', 'Tornadus', 'Reshiram', 'Sawk',
    ],
    WHITE,
    [
      'Caterpie', 'Metapod', 'Butterfree', 'Paras', 'Parasect', 'Misdreavus', 'Poochyena',
      'Mightyena', 'Minun', 'Illumise', 'Mismagius', 'Petilil', 'Lilligant', 'Solosis', 'Duosion',
      'Reuniclus', 'Rufflet', 'Braviary', 'Thundurus', 'Zekrom', 'Throh',
    ],
  ),
  'black-2-white-2': pair(
    BLACK_2,
    [
      'Weedle', 'Kakuna', 'Beedrill', 'Magmar', 'Spinarak', 'Ariados', 'Sudowoodo', 'Heracross',
      'Magby', 'Plusle', 'Volbeat', 'Spoink', 'Grumpig', 'Registeel', 'Latios', 'Buneary',
      'Lopunny', 'Stunky', 'Skuntank', 'Bonsly', 'Gible', 'Gabite', 'Garchomp', 'Magmortar',
      'Cottonee', 'Whimsicott', 'Gothita', 'Gothorita', 'Gothitelle', 'Vullaby', 'Mandibuzz',
      'Zekrom', 'Sawk',
    ],
    WHITE_2,
    [
      'Caterpie', 'Metapod', 'Butterfree', 'Mr. Mime', 'Electabuzz', 'Pinsir', 'Ledyba', 'Ledian',
      'Elekid', 'Skitty', 'Delcatty', 'Minun', 'Illumise', 'Numel', 'Camerupt', 'Regice', 'Latias',
      'Glameow', 'Purugly', 'Mime Jr.', 'Electivire', 'Petilil', 'Lilligant', 'Solosis', 'Duosion',
      'Reuniclus', 'Rufflet', 'Braviary', 'Reshiram', 'Throh',
    ],
  ),
  'x-y-central': XY_CONFIG,
  'x-y-coastal': XY_CONFIG,
  'x-y-mountain': XY_CONFIG,
  'sun-moon': pair(
    SUN,
    [
      'Vulpix', 'Ninetales', 'Cranidos', 'Rampardos', 'Tirtouga', 'Carracosta', 'Cottonee',
      'Whimsicott', 'Rufflet', 'Braviary', 'Passimian', 'Turtonator', 'Solgaleo', 'Buzzwole',
      'Kartana',
    ],
    MOON,
    [
      'Sandshrew', 'Sandslash', 'Shieldon', 'Bastiodon', 'Archen', 'Archeops', 'Petilil',
      'Lilligant', 'Vullaby', 'Mandibuzz', 'Oranguru', 'Drampa', 'Lunala', 'Pheromosa',
      'Celesteela',
    ],
  ),
  'ultra-sun-ultra-moon': pair(
    ULTRA_SUN,
    [
      'Vulpix', 'Ninetales', 'Marowak', 'Omanyte', 'Omastar', 'Houndour', 'Houndoom', 'Raikou',
      'Ho-Oh', 'Anorith', 'Armaldo', 'Latios', 'Groudon', 'Cranidos', 'Rampardos', 'Dialga',
      'Heatran', 'Cottonee', 'Whimsicott', 'Tirtouga', 'Carracosta', 'Golett', 'Golurk',
      'Rufflet', 'Braviary', 'Tornadus', 'Reshiram', 'Clauncher', 'Clawitzer', 'Tyrunt',
      'Tyrantrum', 'Xerneas', 'Turtonator', 'Passimian', 'Solgaleo', 'Buzzwole', 'Kartana',
      'Blacephalon',
    ],
    ULTRA_MOON,
    [
      'Raticate', 'Sandshrew', 'Sandslash', 'Kabuto', 'Kabutops', 'Entei', 'Lugia', 'Electrike',
      'Manectric', 'Baltoy', 'Claydol', 'Lileep', 'Cradily', 'Latias', 'Kyogre', 'Shieldon',
      'Bastiodon', 'Palkia', 'Regigigas', 'Petilil', 'Lilligant', 'Archen', 'Archeops', 'Vullaby',
      'Mandibuzz', 'Thundurus', 'Zekrom', 'Skrelp', 'Dragalge', 'Amaura', 'Aurorus', 'Yveltal',
      'Oranguru', 'Drampa', 'Lunala', 'Pheromosa', 'Celesteela', 'Stakataka',
    ],
  ),
  'sword-shield': SWORD_SHIELD_BASE,
  'isle-of-armor': ISLE_OF_ARMOR,
  'crown-tundra': CROWN_TUNDRA,
  'scarlet-violet': SCARLET_VIOLET_BASE,
  'teal-mask': pair(
    SCARLET,
    ['Gligar', 'Gliscor', 'Cramorant'],
    VIOLET,
    ['Aipom', 'Ambipom', 'Morpeko'],
  ),
  'indigo-disk': pair(
    SCARLET,
    [
      'Vulpix', 'Ninetales', 'Cranidos', 'Rampardos', 'Gouging Fire', 'Raging Bolt',
      'Tauros-paldea-blaze-breed',
    ],
    VIOLET,
    [
      'Sandshrew', 'Sandslash', 'Shieldon', 'Bastiodon', 'Iron Boulder', 'Iron Crown',
      'Tauros-paldea-aqua-breed',
    ],
  ),
};

export function versionFilterForGame(gameId: string): VersionFilterConfig | null {
  return VERSION_FILTERS[gameId] ?? null;
}

/**
 * Checks the exact form slug first (for example Tauros breeds or Indeedee),
 * then falls back to a species/region prefix so regional forms follow their
 * species rule (`ponyta-galar` uses the `ponyta` rule).
 */
export function isAvailableInVersion(
  gameId: string,
  selectedVersion: string,
  pokemon: Pick<PokemonEntry, 'slug' | 'name'>,
): boolean {
  if (selectedVersion === 'All') return true;
  const exclusiveTo = VERSION_FILTERS[gameId]?.exclusiveTo;
  if (!exclusiveTo) return true;
  const slug = pokemon.slug || pokemonKey(pokemon.name);
  if (Object.hasOwn(exclusiveTo, slug)) return exclusiveTo[slug] === selectedVersion;
  let matchingKey = '';
  for (const key of Object.keys(exclusiveTo)) {
    if (key.length > matchingKey.length && slug.startsWith(`${key}-`)) matchingKey = key;
  }
  return !matchingKey || exclusiveTo[matchingKey] === selectedVersion;
}
