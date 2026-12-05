// Armazenamento no aparelho (IndexedDB). Nada sai do celular.
// Se o IndexedDB não estiver disponível (ou no modo demonstração), usa memória.

const NOME = 'controle-financas';
const VERSAO = 1;

function req(r) {
  return new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
}

class BancoIDB {
  constructor(db) { this.db = db; }
  tx(store, modo = 'readonly') { return this.db.transaction(store, modo).objectStore(store); }
  async todos() { return req(this.tx('lancamentos').getAll()); }
  async salvar(lista) {
    const t = this.db.transaction('lancamentos', 'readwrite');
    const s = t.objectStore('lancamentos');
    for (const l of lista) s.put(l);
    return new Promise((ok, erro) => { t.oncomplete = ok; t.onerror = () => erro(t.error); });
  }
  async lerConfig(chave, padrao) {
    const v = await req(this.tx('config').get(chave));
    return v === undefined ? padrao : v.valor;
  }
  async gravarConfig(chave, valor) { return req(this.tx('config', 'readwrite').put({ chave, valor })); }
  async apagarTudo() {
    const t = this.db.transaction(['lancamentos', 'config'], 'readwrite');
    t.objectStore('lancamentos').clear();
    t.objectStore('config').clear();
    return new Promise((ok, erro) => { t.oncomplete = ok; t.onerror = () => erro(t.error); });
  }
}

class BancoMemoria {
  constructor() { this.l = new Map(); this.c = new Map(); }
  async todos() { return [...this.l.values()].map((x) => structuredClone(x)); }
  async salvar(lista) { for (const x of lista) this.l.set(x.chave, structuredClone(x)); }
  async lerConfig(k, padrao) { return this.c.has(k) ? structuredClone(this.c.get(k)) : padrao; }
  async gravarConfig(k, v) { this.c.set(k, structuredClone(v)); }
  async apagarTudo() { this.l.clear(); this.c.clear(); }
}

export async function abrirBanco({ memoria = false } = {}) {
  if (memoria || typeof indexedDB === 'undefined') return new BancoMemoria();
  try {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('lancamentos')) db.createObjectStore('lancamentos', { keyPath: 'chave' });
      if (!db.objectStoreNames.contains('config')) db.createObjectStore('config', { keyPath: 'chave' });
    };
    return new BancoIDB(await req(r));
  } catch {
    return new BancoMemoria();
  }
}
