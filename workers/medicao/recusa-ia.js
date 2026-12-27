// Cópia do recusaIA do Worker logikos-bloqueio-ia (cloud-vision-web: infra/bloqueio-ia/worker.js).
// Rota mais específica: o bloqueio-ia de www./apex não passa por aqui, então a recusa vem junto.
// ponytail: só pelo User-Agent; agente que finge ser navegador passa — aí só Bot Management (pago).
const IA =
  /ChatGPT|OAI-SearchBot|GPTBot|Claude|anthropic|Perplexity|MistralAI|DuckAssist|meta-external|cohere|YouBot|Bytespider|CCBot|Amazonbot|Applebot-Extended|Diffbot|Google-NotebookLM|Google-CloudVertexBot|GoogleOther|AI2Bot|Timpibot|ImagesiftBot|PetalBot|Manus/i;

export const recusaIA = (req) =>
  IA.test(req.headers.get('User-Agent') ?? '')
    ? new Response('Acesso por ferramentas de IA não é permitido neste site.\n', { status: 403 })
    : null;
