// Monta pagina.html (fora do git) a partir da pasta tela/ do repositório privado do projeto.
// Uso: node montar.mjs <pasta tela>. Falha se a página de origem mudou nos pontos que este arquivo ajusta.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const tela = process.argv[2];
if (!tela) throw new Error('uso: node montar.mjs <pasta tela>');
const ler = (n) => readFileSync(join(tela, n), 'utf8');
let s = ler('visita.html');
const troca = (de, para) => {
  const partes = s.split(de);
  if (partes.length !== 2) throw new Error(`esperava 1 vez, achei ${partes.length - 1}: ${de.slice(0, 60)}`);
  s = partes.join(para);
};

troca('/*ESTILO*/', ler('claro.css'));
troca('/*COMUM*/', ler('claro.js'));
troca('<link rel="icon"', '<meta name="robots" content="noindex,nofollow"><link rel="icon"');
// Nada sai do aparelho a não ser pelo Exportar: tira o botão que envia ao computador da bancada.
troca('<button id="servidor" hidden>Guardar no computador</button>', '');
const envio = s.split('\n').filter((l) => l.startsWith("if(location.protocol.startsWith('http')){$('servidor')"));
if (envio.length !== 1) throw new Error('linha do envio ao computador mudou');
troca(`${envio[0]}\n`, '');
troca('</h1></header>', '</h1><span class="nota" id="offline" role="status">Preparando para abrir sem internet…</span></header>');
troca(
  '\ntudo();\n</script>',
  `
tudo();
{const o=$('offline'),nao='Ainda não abre sem internet. Recarregue com internet.';if('serviceWorker'in navigator){navigator.storage?.persist?.().catch(()=>{});
navigator.serviceWorker.register('/medicao/sw.js',{scope:'/medicao'}).catch(()=>{if(!navigator.serviceWorker.controller)o.textContent=nao});
navigator.serviceWorker.ready.then(()=>caches.match('/medicao')).then(c=>{o.textContent=c?'Pronta para abrir sem internet.':nao}).catch(()=>{o.textContent=nao})}else o.textContent=nao}
</script>`,
);
if (/servidor/.test(s)) throw new Error('sobrou referência ao envio');
writeFileSync(new URL('./pagina.html', import.meta.url), s);
console.log(`pagina.html: ${s.length} caracteres`);
