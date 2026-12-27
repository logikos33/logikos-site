// Porta com código, no mesmo padrão das páginas reservadas (secret ACESSO, cookie HttpOnly na rota).
// Separada do worker.js para o teste rodar no Node sem os módulos de texto.
import { recusaIA } from './recusa-ia.js';

export const BASE = '/medicao';
const COOKIE = 'lk_medicao';

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
const norm = (s) =>
  String(s ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
// Compara sempre resumos, nunca o código em si.
const selo = async (codigo, sal) => hex(await sha(`medicao|${norm(codigo)}|${sal}`));

const CABECALHOS = {
  'cache-control': 'private, no-store, no-transform',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
const texto = (b, status) => new Response(b, { status, headers: { ...CABECALHOS, 'content-type': 'text/plain; charset=utf-8' } });
const html = (b, csp, status = 200, extra = {}) =>
  new Response(b, {
    status,
    headers: {
      ...CABECALHOS,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; ${csp}`,
      ...extra,
    },
  });

// Só o script da própria página roda, e a página não tem para onde enviar nada (connect-src cai no 'none').
async function cspDaPagina(pagina) {
  const hashes = [...pagina.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(async (m) => {
    const b = new Uint8Array(await sha(m[1]));
    return `'sha256-${btoa(String.fromCharCode(...b))}'`;
  });
  return `script-src ${(await Promise.all(hashes)).join(' ')}; worker-src 'self'; img-src data:; form-action 'none'`;
}

export async function responder(request, env, { PAGINA, PORTA, SW }) {
  const recusa = recusaIA(request);
  if (recusa) return recusa;
  const p = new URL(request.url).pathname.replace(/\/+$/, '');
  if (p !== BASE && !p.startsWith(`${BASE}/`)) return fetch(request); // /medicao-outra-coisa segue para o site
  if (!norm(env.ACESSO)) return texto('Acesso ainda não configurado.', 503);
  const porta = (erro, status) =>
    html(PORTA.replace('__ERRO__', erro && `<p class="erro" role="alert">${erro}</p>`), "img-src 'self'; form-action 'self'", status);

  // O service worker não tem conteúdo da página; fica aberto para poder se atualizar com o cookie vencido.
  if (p === `${BASE}/sw.js`)
    return new Response(SW, {
      headers: { ...CABECALHOS, 'content-type': 'text/javascript; charset=utf-8', 'service-worker-allowed': BASE },
    });

  const certo = await selo(env.ACESSO, env.SAL);
  if (request.method === 'POST' && p === BASE) {
    const { success } = await env.TENTATIVAS.limit({ key: request.headers.get('cf-connecting-ip') ?? 'sem-ip' });
    if (!success) return porta('Muitas tentativas. Espere um minuto e tente de novo.', 429);
    const f = await request.formData().catch(() => null);
    if ((await selo(f?.get('codigo'), env.SAL)) !== certo) return porta('Código não confere. Tente de novo.', 401);
    return new Response(null, {
      status: 303,
      headers: {
        ...CABECALHOS,
        location: BASE,
        'set-cookie': `${COOKIE}=${certo}; Path=${BASE}; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }
  const entrou = (request.headers.get('cookie') ?? '').split(/;\s*/).includes(`${COOKIE}=${certo}`);
  if (p !== BASE) return entrou ? texto('Não encontrado.', 404) : texto('Acesso negado.', 401);
  // x-medicao é o que o service worker confere antes de guardar: a tela do código nunca vai para o cache.
  return entrou ? html(PAGINA, await cspDaPagina(PAGINA), 200, { 'x-medicao': 'pagina' }) : porta('', 200);
}
