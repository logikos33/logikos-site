# logikos-medicao

Página de campo em `www.logikosvision.com.br/medicao`, com código de acesso, que abre sem internet depois da primeira vez.
Sem link no site, `noindex`, recusa leitores de IA. É um Worker à parte: publicar aqui não publica o site, e vice-versa.

- **O conteúdo da página não entra neste repositório, que é público.** `pagina.html` está no `.gitignore` e sai do repositório
  privado do projeto com `montar.mjs`, que também tira o botão de envio ao computador e liga o service worker.
- Código: secret `ACESSO` (cópia local em `~/logikos/material-comercial/medicao/ACESSO`, chmod 600). Cookie HttpOnly de 90 dias.
  10 tentativas por minuto por IP.
- O que for preenchido fica no `localStorage` do aparelho e sai só pelo Exportar. A CSP não deixa a página enviar nada.
- `sw.js` só guarda a resposta com o cabeçalho `x-medicao`. Versão nova da página aparece na segunda abertura com internet.
- Trocar o código não apaga a cópia de quem já entrou: aquele aparelho continua abrindo a página, sem receber versão nova.

```sh
node montar.mjs <pasta tela do projeto>                        # gera pagina.html
pnpm dlx wrangler@4.156.0 deploy                               # publica
pnpm dlx wrangler@4.156.0 secret put ACESSO < <arquivo>        # troca o código (derruba os cookies antigos)
node conferir.mjs <arquivo do código>                          # confere no endereço publicado, em navegador
pnpm dlx wrangler@4.156.0 versions list                        # e `rollback <id>` para voltar uma versão
pnpm dlx wrangler@4.156.0 delete                               # tira do ar; o endereço volta a dar 404
```
