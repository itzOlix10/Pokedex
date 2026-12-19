import { Component } from '@angular/core';
import { PokedexShell } from './pokedex/pokedex-api-shell';

@Component({
  imports: [PokedexShell],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
