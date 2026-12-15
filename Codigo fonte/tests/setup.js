// tests/setup.js — roda antes de cada arquivo de teste (setupFiles do Vitest).
// Reseta o pool para que seja recriado com as variáveis de ambiente já definidas
// pelo global-setup (que roda uma vez antes de tudo).
import { resetPool } from '../src/config/db.js';
resetPool();
