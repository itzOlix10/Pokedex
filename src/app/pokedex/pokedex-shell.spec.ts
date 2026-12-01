import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PokedexShell } from './pokedex-shell';

describe('PokedexShell', () => {
  let component: PokedexShell;
  let fixture: ComponentFixture<PokedexShell>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PokedexShell],
    }).compileComponents();

    fixture = TestBed.createComponent(PokedexShell);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
