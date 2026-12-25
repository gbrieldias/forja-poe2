import { Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withComponentInputBinding, withHashLocation } from '@angular/router';
import { ROTAS } from './app/rotas';

@Component({ selector: 'f-raiz', imports: [RouterOutlet], template: '<router-outlet />' })
class Raiz {}
bootstrapApplication(Raiz, { providers: [provideZonelessChangeDetection(), provideRouter(ROTAS, withHashLocation(), withComponentInputBinding())] }).catch((e) => console.error(e));
