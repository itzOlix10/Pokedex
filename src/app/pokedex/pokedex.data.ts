import { PokemonEntry, RegionGroup } from './pokedex.model';

export const REGIONS: RegionGroup[] = [
  {
    name: 'Kanto',
    headerBg: '#a6cc70',
    starters: [
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/1.png',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/4.png',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/7.png',
    ],
    games: [
      {
        id: 'red-blue',
        label: 'Red & Blue',
        gradient: 'linear-gradient(115deg, #d82c18 49.5%, #1c45e8 50.5%)',
        hasAbilities: false,
      },
      {
        id: 'frlg',
        label: 'FireRed & LeafGreen',
        gradient: 'linear-gradient(115deg, #f05010 49.5%, #78c818 50.5%)',
        hasAbilities: true,
      },
    ],
  },
  {
    name: 'Johto',
    headerBg: '#d8cf78',
    starters: [
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/152.png',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/155.png',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/158.png',
    ],
    games: [
      {
        id: 'gold-silver',
        label: 'Gold & Silver',
        gradient: 'linear-gradient(115deg, #d8a018 49.5%, #b8b8c0 50.5%)',
        textColor: '#000',
        hasAbilities: false,
      },
      {
        id: 'hgss',
        label: 'HeartGold & SoulSilver',
        gradient: 'linear-gradient(115deg, #e8b010 49.5%, #b0b8d0 50.5%)',
        textColor: '#000',
        hasAbilities: true,
      },
    ],
  },
];

export const ALL_POKEMON: PokemonEntry[] = [
  {
    dex: '#001',
    sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/1.png',
    name: 'Bulbasaur',
    types: ['Grass', 'Poison'],
    abilities: ['Overgrow', 'Chlorophyll'],
    hp: 45,
    atk: 49,
    def: 49,
    spAtk: 65,
    spDef: 65,
    spd: 45,
  },
  {
    dex: '#004',
    sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/4.png',
    name: 'Charmander',
    types: ['Fire'],
    abilities: ['Blaze', 'Solar Power'],
    hp: 39,
    atk: 52,
    def: 43,
    spAtk: 60,
    spDef: 50,
    spd: 65,
  },
  {
    dex: '#152',
    sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/152.png',
    name: 'Chikorita',
    types: ['Grass'],
    abilities: ['Overgrow', 'Leaf Guard'],
    hp: 45,
    atk: 49,
    def: 65,
    spAtk: 49,
    spDef: 65,
    spd: 45,
  },
];
