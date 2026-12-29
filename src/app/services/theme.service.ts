import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'nox-color-scheme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly _pref$ = new BehaviorSubject<ThemePreference>(this.readStored());
  readonly preference$ = this._pref$.asObservable();

  constructor() {
    this.applyMeta(this._pref$.value);
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) {
          const next = this.readStored();
          this._pref$.next(next);
          this.applyMeta(next);
        }
      });
    }
  }

  get preference(): ThemePreference {
    return this._pref$.value;
  }

  get systemScheme(): 'light' | 'dark' {
    if (typeof window === 'undefined' || !window.matchMedia) return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  get resolvedScheme(): 'light' | 'dark' {
    const p = this._pref$.value;
    return p === 'system' ? this.systemScheme : p;
  }

  setPreference(pref: ThemePreference): void {
    this._pref$.next(pref);
    try {
      if (pref === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, pref);
      }
    } catch {
      // storage blocked; theme still applies in-memory
    }
    this.applyMeta(pref);
  }

  /**
   * Two-state comfort toggle following Modern Web Guidance:
   * Switches to the opposite of the currently rendered scheme; if that matches
   * the OS preference, removes the stored override so the site follows the OS again.
   */
  toggleQuick(): void {
    const target: 'light' | 'dark' = this.resolvedScheme === 'dark' ? 'light' : 'dark';
    if (target === this.systemScheme) {
      this.setPreference('system');
    } else {
      this.setPreference(target);
    }
  }

  private readStored(): ThemePreference {
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      if (val === 'light' || val === 'dark') return val;
    } catch {
      // ignore
    }
    return 'system';
  }

  private applyMeta(pref: ThemePreference): void {
    if (typeof document === 'undefined') return;
    let meta = document.querySelector('meta[name="color-scheme"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'color-scheme';
      document.head.appendChild(meta);
    }
    meta.content = pref === 'system' ? 'light dark' : pref;
  }
}
