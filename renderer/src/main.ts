import { Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withComponentInputBinding, withHashLocation } from '@angular/router';
import { Abertura } from './app/layout/abertura';
import { ROTAS } from './app/rotas';

@Component({ selector: 'f-raiz', imports: [Abertura, RouterOutlet], template: '<router-outlet /><f-abertura />' })
class Raiz {}
bootstrapApplication(Raiz, { providers: [provideZonelessChangeDetection(), provideRouter(ROTAS, withHashLocation(), withComponentInputBinding())] }).catch((e) => console.error(e));
