export interface GameOption {
  id: string;
  label: string;
  gradient: string;
  textColor?: string;
  hasAbilities: boolean;
}

export interface RegionGroup {
  name: string;
  headerBg: string;
  starters: string[];
  games: GameOption[];
}

export interface PokemonEntry {
  dex: string;
  sprite: string;
  /** Numeric PokeAPI id of the form, cached to avoid parsing sprite URLs repeatedly. */
  spriteId?: string;
  name: string;
  slug?: string;
  speciesId?: number;
  types: string[];
  abilities: string[];
  hp: number;
  atk: number;
  def: number;
  spAtk: number;
  spDef: number;
  spd: number;
  evYield?: { stat: string; amount: number }[];
}
