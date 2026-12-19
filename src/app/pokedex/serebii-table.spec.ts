import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SerebiiTable } from './serebii-table';
import { PokemonEntry } from './pokedex.model';

const pikachu: PokemonEntry = {
  dex: '#025',
  spriteId: '25',
  speciesId: 25,
  name: 'Pikachu',
  slug: 'pikachu',
  sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png',
  types: ['Electric'],
  abilities: ['Static'],
  hp: 35,
  atk: 55,
  def: 40,
  spAtk: 50,
  spDef: 50,
  spd: 90,
  evYield: [{ stat: 'speed', amount: 2 }],
};

describe('SerebiiTable', () => {
  let component: SerebiiTable;
  let fixture: ComponentFixture<SerebiiTable>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SerebiiTable],
    }).compileComponents();

    fixture = TestBed.createComponent(SerebiiTable);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('says "no favorites yet" only when the favorites list is empty', () => {
    fixture.componentRef.setInput('game', { id: 'favorites', label: 'Ulubione', gradient: '', hasAbilities: true });
    fixture.componentRef.setInput('pokemonList', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-state h3')?.textContent).toContain('Nie masz jeszcze ulubionych');
  });

  it('shows a filter message when a search hides existing favorites', () => {
    fixture.componentRef.setInput('game', { id: 'favorites', label: 'Ulubione', gradient: '', hasAbilities: true });
    fixture.componentRef.setInput('pokemonList', [pikachu]);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.search-box input') as HTMLInputElement;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-state h3')?.textContent).toContain('Nie znaleziono Pokémonów');
  });

  it('shows a filter message when a search hides existing history', () => {
    fixture.componentRef.setInput('game', { id: 'recent', label: 'Historia', gradient: '', hasAbilities: true });
    fixture.componentRef.setInput('pokemonList', [pikachu]);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.search-box input') as HTMLInputElement;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-state h3')?.textContent).toContain('Nie znaleziono Pokémonów');
  });

  it('filters Sword and Shield Pokémon with the version dropdown', () => {
    const deino: PokemonEntry = {
      ...pikachu,
      dex: '#633',
      spriteId: '633',
      speciesId: 633,
      name: 'Deino',
      slug: 'deino',
      sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/633.png',
      types: ['Dark', 'Dragon'],
    };
    const larvitar: PokemonEntry = {
      ...pikachu,
      dex: '#246',
      spriteId: '246',
      speciesId: 246,
      name: 'Larvitar',
      slug: 'larvitar',
      sprite: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/246.png',
      types: ['Rock', 'Ground'],
    };
    fixture.componentRef.setInput('game', { id: 'sword-shield', label: 'Sword & Shield', gradient: '', hasAbilities: true });
    fixture.componentRef.setInput('pokemonList', [deino, larvitar, pikachu]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.version-filter')).toBeTruthy();
    const cardNames = (): (string | undefined)[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.pokemon-info h3') as NodeListOf<HTMLHeadingElement>).map(
        (item) => item.textContent?.trim(),
      );

    component.selectedVersion.set('sword');
    fixture.detectChanges();
    expect(cardNames()).toEqual(['Deino', 'Pikachu']);

    component.selectedVersion.set('shield');
    fixture.detectChanges();
    expect(cardNames()).toEqual(['Larvitar', 'Pikachu']);
  });

  it('does not show the version dropdown for a single-version game', () => {
    fixture.componentRef.setInput('game', { id: 'national', label: 'Wszystkie Pokémony', gradient: '', hasAbilities: true });
    fixture.componentRef.setInput('pokemonList', [pikachu]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.version-filter')).toBeNull();
  });
});
