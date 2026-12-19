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
});
