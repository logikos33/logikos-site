// Guarda uma cópia da página para abrir sem internet. Não toca no localStorage, onde ficam os dados.
const CACHE = 'medicao';
const PAGINA = '/medicao';

// Só guarda a página de verdade (cabeçalho x-medicao); tela de código, erro e aviso do Wi-Fi ficam de fora.
async function buscar() {
  const r = await fetch(PAGINA, { credentials: 'same-origin', cache: 'no-store' });
  const boa = r.ok && r.headers.get('x-medicao') === 'pagina';
  if (boa) await (await caches.open(CACHE)).put(PAGINA, r.clone());
  return { r, boa };
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    buscar().then(({ boa }) => {
      if (!boa) throw new Error('sem a página, não instala');
      return self.skipWaiting();
    }),
  );
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Abre pela cópia na hora e atualiza por trás: versão nova aparece na abertura seguinte.
self.addEventListener('fetch', (e) => {
  const caminho = new URL(e.request.url).pathname.replace(/\/+$/, '');
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET' || caminho !== PAGINA) return;
  const rede = buscar();
  e.waitUntil(rede.catch(() => {}));
  e.respondWith(caches.match(PAGINA, { cacheName: CACHE }).then((copia) => copia ?? rede.then(({ r }) => r)));
});
