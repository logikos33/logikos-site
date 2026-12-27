// www.logikosvision.com.br/medicao: página de campo com código de acesso, que abre sem internet depois da 1ª vez.
import PAGINA from './pagina.html'; // fora do git (repositório público): sai de montar.mjs
import PORTA from './porta.html';
import SW from './sw.js';
import { responder } from './porta.js';

export default { fetch: (request, env) => responder(request, env, { PAGINA, PORTA, SW }) };
