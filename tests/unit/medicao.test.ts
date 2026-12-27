// Porta com código (workers/medicao): sem código válido nada da página sai, por nenhum caminho.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { responder } from '../../workers/medicao/porta.js';

const URL_BASE = 'https://www.logikosvision.com.br/medicao';
const SEGREDO = '<p>conteudo-reservado</p>';
const textos = { PAGINA: `${SEGREDO}<script>1</script>`, PORTA: '<form>__ERRO__</form>', SW: '// sw' };
const ambiente = (livre = true) => ({ ACESSO: 'ABCD-EFGH', SAL: 'sal', TENTATIVAS: { limit: async () => ({ success: livre }) } });
const pedir = (caminho = '', init: RequestInit = {}, env: object = ambiente()) =>
  responder(new Request(URL_BASE + caminho, init), env, textos);
const entrar = (codigo: string, env?: object) => pedir('', { method: 'POST', body: new URLSearchParams({ codigo }) }, env);

describe('porta da medição', () => {
  it('sem código, nenhum caminho entrega a página', async () => {
    for (const c of ['', '/', '?x=1', '/pagina.html', '/worker.js', '/sw.js', '/a/b']) {
      const r = await pedir(c);
      assert.ok(!(await r.text()).includes(SEGREDO), c);
      assert.equal(r.headers.get('x-medicao'), null, c);
      assert.match(r.headers.get('x-robots-tag') ?? '', /noindex/, c);
    }
  });

  it('código errado, vazio ou cookie forjado não entram', async () => {
    for (const c of ['ERRADO', '']) {
      const r = await entrar(c);
      assert.equal(r.status, 401);
      assert.equal(r.headers.get('set-cookie'), null);
    }
    const r = await pedir('', { headers: { cookie: 'lk_medicao=ABCDEFGH' } });
    assert.ok(!(await r.text()).includes(SEGREDO));
  });

  it('código certo, sem ligar para hífen e maiúscula, abre a página', async () => {
    const r = await entrar(' abcd efgh ');
    assert.equal(r.status, 303);
    const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    assert.ok(!cookie.includes('ABCD'));
    const pagina = await pedir('', { headers: { cookie } });
    assert.ok((await pagina.text()).includes(SEGREDO));
    assert.equal(pagina.headers.get('x-medicao'), 'pagina');
    assert.match(pagina.headers.get('content-security-policy') ?? '', /default-src 'none'.*script-src 'sha256-/);
  });

  it('para no limite de tentativas e fecha se o segredo faltar', async () => {
    assert.equal((await entrar('ABCD-EFGH', ambiente(false))).status, 429);
    assert.equal((await pedir('', {}, { ...ambiente(), ACESSO: '' })).status, 503);
  });
});
