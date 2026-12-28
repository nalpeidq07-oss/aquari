// Portuguese and Spanish interface. Fixed interface text is swapped on the page; chats and model names are left alone.
import { data, flush } from "./data";

const ROWS: string[][] = [
  ["New chat", "Novo chat", "Nuevo chat"],
  ["Search chats", "Buscar chats", "Buscar chats"],
  ["Compare models", "Comparar modelos", "Comparar modelos"],
  ["Local AI", "IA local", "IA local"],
  ["Run a model on your own device", "Rode um modelo no seu aparelho", "Ejecuta un modelo en tu dispositivo"],
  ["These models run on this device. Your messages stay here. Web search and images don't work with them.", "Estes modelos rodam neste aparelho. Suas mensagens ficam aqui. Busca na web e imagens não funcionam com eles.", "Estos modelos se ejecutan en este dispositivo. Tus mensajes se quedan aquí. La búsqueda web y las imágenes no funcionan con ellos."],
  ["Checking your device…", "Analisando seu aparelho…", "Analizando tu dispositivo…"],
  ["Loading models…", "Carregando modelos…", "Cargando modelos…"],
  ["Memory", "Memória", "Memoria"],
  ["Mode", "Modo", "Modo"],
  ["Download", "Baixar", "Descargar"],
  ["Use", "Usar", "Usar"],
  ["Best for you", "Melhor para você", "Mejor para ti"],
  ["Delete downloaded models", "Apagar modelos baixados", "Borrar modelos descargados"],
  ["Browsers only give a rough memory figure. Change it if yours is different.", "O navegador só informa a memória aproximada. Mude se a sua for diferente.", "El navegador solo da una cifra aproximada de memoria. Cámbiala si la tuya es distinta."],
  ["Compare", "Comparar", "Comparar"],
  ["Library", "Biblioteca", "Biblioteca"],
  ["Projects", "Projetos", "Proyectos"],
  ["New project", "Novo projeto", "Nuevo proyecto"],
  ["Chats", "Chats", "Chats"],
  ["Your chats will appear here.", "Seus chats aparecerão aqui.", "Tus chats aparecerán aquí."],
  ["Guest", "Visitante", "Invitado"],
  ["guest", "visitante", "invitado"],
  ["Today", "Hoje", "Hoy"],
  ["Yesterday", "Ontem", "Ayer"],
  ["Previous 7 days", "Últimos 7 dias", "Últimos 7 días"],
  ["Previous 30 days", "Últimos 30 dias", "Últimos 30 días"],
  ["Older", "Mais antigos", "Anteriores"],
  ["Pinned", "Fixados", "Fijados"],
  ["Good morning", "Bom dia", "Buenos días"],
  ["Good afternoon", "Boa tarde", "Buenas tardes"],
  ["Good evening", "Boa noite", "Buenas noches"],
  ["What can I help you with today?", "Como posso ajudar hoje?", "¿En qué puedo ayudarte hoy?"],
  ["Ready when you are.", "Quando quiser.", "Cuando quieras."],
  ["What can I help with?", "Como posso ajudar?", "¿En qué puedo ayudar?"],
  ["Where should we begin?", "Por onde começamos?", "¿Por dónde empezamos?"],
  ["What's on the agenda today?", "Qual é a pauta de hoje?", "¿Qué hay en la agenda hoy?"],
  ["Ready to dive in?", "Vamos começar?", "¿Empezamos?"],
  ["Draft", "Redigir", "Redactar"],
  ["Write a project status update for my team", "Escreva um relatório de status do projeto para minha equipe", "Escribe un informe de estado del proyecto para mi equipo"],
  ["Brainstorm", "Ideias", "Ideas"],
  ["Give me 10 ideas for improving customer onboarding", "Dê 10 ideias para melhorar a integração de clientes", "Dame 10 ideas para mejorar la incorporación de clientes"],
  ["Code", "Código", "Código"],
  ["Write a SQL query for monthly active users", "Escreva uma consulta SQL de usuários ativos mensais", "Escribe una consulta SQL de usuarios activos mensuales"],
  ["Create", "Criar", "Crear"],
  ["Draw a watercolor lighthouse at dawn", "Desenhe um farol em aquarela ao amanhecer", "Dibuja un faro en acuarela al amanecer"],
  ["Sidebar", "Barra lateral", "Barra lateral"],
  ["Open sidebar", "Abrir barra lateral", "Abrir barra lateral"],
  ["Close sidebar", "Fechar barra lateral", "Cerrar barra lateral"],
  ["Open profile menu", "Abrir menu do perfil", "Abrir menú del perfil"],
  ["Turn on temporary chat", "Ativar chat temporário", "Activar chat temporal"],
  ["Thinking", "Raciocínio", "Razonamiento"],
  ["Thinking effort", "Esforço de raciocínio", "Esfuerzo de razonamiento"],
  ["Thinking effort ·", "Esforço de raciocínio ·", "Esfuerzo de razonamiento ·"],
  ["Auto", "Auto", "Auto"],
  ["Instant", "Instantâneo", "Instantáneo"],
  ["Minimal", "Mínimo", "Mínimo"],
  ["Low", "Baixo", "Bajo"],
  ["Medium", "Médio", "Medio"],
  ["High", "Alto", "Alto"],
  ["Extra high", "Muito alto", "Muy alto"],
  ["Max", "Máximo", "Máximo"],
  ["The model decides", "O modelo decide", "El modelo decide"],
  ["Answer right away", "Responder na hora", "Responder al instante"],
  ["Quick reasoning", "Raciocínio rápido", "Razonamiento rápido"],
  ["Balanced", "Equilibrado", "Equilibrado"],
  ["Think carefully", "Pensar com cuidado", "Pensar con cuidado"],
  ["Think much longer", "Pensar bem mais", "Pensar mucho más"],
  ["Everything it has", "Capacidade total", "Máxima capacidad"],
  ["Sent to the model as its reasoning effort.", "Enviado ao modelo como esforço de raciocínio.", "Se envía al modelo como esfuerzo de razonamiento."],
  ["Add files and more", "Adicionar arquivos e mais", "Añadir archivos y más"],
  ["Add photos & files", "Adicionar fotos e arquivos", "Añadir fotos y archivos"],
  ["Voice mode", "Modo de voz", "Modo de voz"],
  ["Create image", "Criar imagem", "Crear imagen"],
  ["Create an image", "Criar uma imagem", "Crear una imagen"],
  ["Deep research", "Pesquisa aprofundada", "Investigación a fondo"],
  ["Web search", "Busca na web", "Búsqueda web"],
  ["Shopping research", "Pesquisa de compras", "Búsqueda de compras"],
  ["More", "Mais", "Más"],
  ["Message…", "Mensagem…", "Mensaje…"],
  ["Writing…", "Escrevendo…", "Escribiendo…"],
  ["Incomplete file", "Arquivo incompleto", "Archivo incompleto"],
  ["Message Aquari", "Mensagem para Aquari", "Mensaje para Aquari"],
  ["Dictate", "Ditar", "Dictar"],
  ["Send prompt", "Enviar", "Enviar"],
  ["All models", "Todos os modelos", "Todos los modelos"],
  ["The highest-scoring Free model right now", "O modelo Free com a maior nota agora", "El modelo Free con mejor puntuación ahora"],
  ["Some chats here use your provider credit, which is Free if you did not buy credits", "Alguns chats aqui usam o crédito do seu provedor, que é grátis se você não comprou créditos", "Algunos chats aquí usan el crédito de tu proveedor, que es gratis si no compraste créditos"],
  ["Live from Puter", "Ao vivo do Puter", "En vivo desde Puter"],
  ["Refresh", "Atualizar", "Actualizar"],
  ["Search models", "Buscar modelos", "Buscar modelos"],
  ["Companies", "Empresas", "Empresas"],
  ["Change name", "Mudar nome", "Cambiar nombre"],
  ["Upgrade plan", "Fazer upgrade", "Mejorar plan"],
  ["Personalization", "Personalização", "Personalización"],
  ["Settings", "Configurações", "Configuración"],
  ["Keyboard shortcuts", "Atalhos do teclado", "Atajos de teclado"],
  ["General", "Geral", "General"],
  ["Notifications", "Notificações", "Notificaciones"],
  ["Apps", "Apps", "Apps"],
  ["Data controls", "Controle de dados", "Controles de datos"],
  ["Security", "Segurança", "Seguridad"],
  ["API providers", "Provedores de API", "Proveedores de API"],
  ["Account", "Conta", "Cuenta"],
  ["Secure your account", "Proteja sua conta", "Protege tu cuenta"],
  ["Add multi-factor authentication (MFA), like a passkey or text message, to help protect your account when logging in.", "Adicione autenticação multifator (MFA), como chave de acesso ou SMS, para proteger sua conta.", "Añade autenticación multifactor (MFA), como una clave de acceso o SMS, para proteger tu cuenta."],
  ["Set up MFA", "Configurar MFA", "Configurar MFA"],
  ["Appearance", "Aparência", "Apariencia"],
  ["Dark", "Escuro", "Oscuro"],
  ["Light", "Claro", "Claro"],
  ["System", "Sistema", "Sistema"],
  ["Accent color", "Cor de destaque", "Color de énfasis"],
  ["Default", "Padrão", "Predeterminado"],
  ["Language", "Idioma", "Idioma"],
  ["Auto-detect", "Detectar automaticamente", "Detectar automáticamente"],
  ["Spoken language", "Idioma falado", "Idioma hablado"],
  ["For best results, select the language you mainly speak. If it's not listed, it may still be supported via auto-detection.", "Escolha o idioma que você mais fala. Se não estiver na lista, a detecção automática ainda pode reconhecê-lo.", "Elige el idioma que más hablas. Si no aparece, la detección automática aún puede reconocerlo."],
  ["Voice", "Voz", "Voz"],
  ["Play", "Ouvir", "Escuchar"],
  ["Show additional models", "Mostrar mais modelos", "Mostrar más modelos"],
  ["Aquari is a demo app. Not affiliated with any AI model provider.", "Aquari é um app de demonstração, sem vínculo com provedores de modelos de IA.", "Aquari es una app de demostración, sin relación con proveedores de modelos de IA."],
  ["Close", "Fechar", "Cerrar"],
  ["Dismiss", "Dispensar", "Descartar"],
  ["Base style and tone", "Estilo e tom", "Estilo y tono"],
  ["Characteristics", "Características", "Características"],
  ["Warm", "Acolhedor", "Cálido"],
  ["Enthusiastic", "Entusiasmado", "Entusiasta"],
  ["Headers & Lists", "Títulos e listas", "Títulos y listas"],
  ["Emoji", "Emoji", "Emoji"],
  ["Custom instructions", "Instruções personalizadas", "Instrucciones personalizadas"],
  ["About you", "Sobre você", "Sobre ti"],
  ["Nickname", "Apelido", "Apodo"],
  ["Occupation", "Profissão", "Ocupación"],
  ["More about you", "Mais sobre você", "Más sobre ti"],
  ["Memory", "Memória", "Memoria"],
  ["Reference saved memories", "Usar memórias salvas", "Usar recuerdos guardados"],
  ["Reference chat history", "Usar histórico de chats", "Usar historial de chats"],
  ["Saved memories", "Memórias salvas", "Recuerdos guardados"],
  ["Manage", "Gerenciar", "Gestionar"],
  ["On", "Ativado", "Activado"],
  ["Off", "Desativado", "Desactivado"],
  ["Improve the model for everyone", "Melhorar o modelo para todos", "Mejorar el modelo para todos"],
  ["Shared links", "Links compartilhados", "Enlaces compartidos"],
  ["Archived chats", "Chats arquivados", "Chats archivados"],
  ["Archive all chats", "Arquivar todos os chats", "Archivar todos los chats"],
  ["Archive all", "Arquivar tudo", "Archivar todo"],
  ["Delete all chats", "Excluir todos os chats", "Eliminar todos los chats"],
  ["Delete all", "Excluir tudo", "Eliminar todo"],
  ["Import from ChatGPT", "Importar do ChatGPT", "Importar de ChatGPT"],
  ["Choose conversations.json from your ChatGPT data export (unzip it first).", "Escolha o conversations.json da exportação de dados do ChatGPT (descompacte antes).", "Elige conversations.json de la exportación de datos de ChatGPT (descomprímela antes)."],
  ["Import", "Importar", "Importar"],
  ["Move between devices", "Passar para outro aparelho", "Pasar a otro dispositivo"],
  ["Back up saves your chats to your Puter storage. Restore on another device adds the ones missing there.", "\"Fazer backup\" salva seus chats no seu Puter. \"Restaurar\" em outro aparelho adiciona os que faltam.", "\"Hacer copia\" guarda tus chats en tu Puter. \"Restaurar\" en otro dispositivo añade los que falten."],
  ["Back up", "Fazer backup", "Hacer copia"],
  ["Restore", "Restaurar", "Restaurar"],
  ["Export data", "Exportar dados", "Exportar datos"],
  ["Download your chats, projects and settings as a JSON file.", "Baixe seus chats, projetos e configurações em um arquivo JSON.", "Descarga tus chats, proyectos y ajustes en un archivo JSON."],
  ["Export", "Exportar", "Exportar"],
  ["Aquari uses Puter first. When you hit a limit, it can continue with one of these free services. Keys are stored only on this device.", "O Aquari usa o Puter primeiro. Quando você atinge um limite, ele pode continuar com um destes serviços gratuitos. As chaves ficam só neste aparelho.", "Aquari usa Puter primero. Cuando alcanzas un límite, puede continuar con uno de estos servicios gratuitos. Las claves se guardan solo en este dispositivo."],
  ["Main service", "Serviço principal", "Servicio principal"],
  ["Sign in", "Entrar", "Iniciar sesión"],
  ["Add key", "Adicionar chave", "Añadir clave"],
  ["Connected", "Conectado", "Conectado"],
  ["Each answer is a separate request on your Puter credit.", "Cada resposta é um pedido separado no seu crédito do Puter.", "Cada respuesta es una solicitud aparte de tu crédito de Puter."],
  ["Ask all of them the same thing", "Faça a mesma pergunta a todos", "Haz la misma pregunta a todos"],
  ["No model", "Nenhum modelo", "Ningún modelo"],
  ["Answering…", "Respondendo…", "Respondiendo…"],
  ["Share", "Compartilhar", "Compartir"],
  ["Aquari can make mistakes. Check important info.", "O Aquari pode errar. Confira informações importantes.", "Aquari puede cometer errores. Comprueba la información importante."],
  ["Open conversation options", "Opções da conversa", "Opciones de la conversación"],
  ["Copy", "Copiar", "Copiar"],
  ["Edit message", "Editar mensagem", "Editar mensaje"],
  ["Good response", "Boa resposta", "Buena respuesta"],
  ["Bad response", "Resposta ruim", "Mala respuesta"],
  ["Try again", "Tentar de novo", "Intentar de nuevo"],
  ["Retry", "Tentar de novo", "Reintentar"],
  ["More actions", "Mais ações", "Más acciones"],
  ["Read aloud", "Ler em voz alta", "Leer en voz alta"],
  ["Stop", "Parar", "Detener"],
  ["Branch in new chat", "Ramificar em novo chat", "Ramificar en un chat nuevo"],
  ["Report", "Denunciar", "Denunciar"],
  ["Cancel", "Cancelar", "Cancelar"],
  ["Send", "Enviar", "Enviar"],
  ["Delete", "Excluir", "Eliminar"],
  ["Rename", "Renomear", "Renombrar"],
  ["Archive", "Arquivar", "Archivar"],
  ["Pin chat", "Fixar chat", "Fijar chat"],
  ["Unpin chat", "Desafixar chat", "Desfijar chat"],
  ["Move to project", "Mover para projeto", "Mover a proyecto"],
  ["Download", "Baixar", "Descargar"],
  ["Scroll to bottom", "Ir para o fim", "Ir al final"],
  ["Copy link", "Copiar link", "Copiar enlace"],
  ["Link copied!", "Link copiado!", "¡Enlace copiado!"],
  ["Anyone with the link can read this chat's text. It can't be unshared.", "Quem tiver o link pode ler o texto deste chat. Não é possível desfazer.", "Cualquiera con el enlace puede leer el texto de este chat. No se puede deshacer."],
  ["Someone shared this conversation. Aquari hasn't checked it.", "Alguém compartilhou esta conversa. O Aquari não a verificou.", "Alguien compartió esta conversación. Aquari no la ha revisado."],
  ["Continue this chat", "Continuar este chat", "Continuar este chat"],
  ["This link doesn't work", "Este link não funciona", "Este enlace no funciona"],
  ["It may have been cut off. Ask for it again.", "Ele pode ter sido cortado. Peça de novo.", "Puede que esté cortado. Pídelo de nuevo."],
  ["Go to Aquari", "Ir para o Aquari", "Ir a Aquari"],
  ["Aquari is not affiliated with any AI model provider.", "O Aquari não tem vínculo com provedores de modelos de IA.", "Aquari no tiene relación con proveedores de modelos de IA."],
  ["Oop - Your usage limit in", "Ops - Seu limite de uso em", "Ups - Tu límite de uso en"],
  ["was hit. Don't worry, you can still continue by using", "foi atingido. Não se preocupe, você ainda pode continuar usando", "se alcanzó. No te preocupes, puedes seguir usando"],
  ["was hit.", "foi atingido.", "se alcanzó."],
  ["There are no other free services to suggest right now.", "Não há outros serviços gratuitos para sugerir agora.", "No hay otros servicios gratuitos que sugerir ahora."],
  ["This provider gives you a Free Trial. Click \"I can't get it\" to use another one.", "Este provedor oferece um teste grátis. Clique em \"Não consigo\" para usar outro.", "Este proveedor ofrece una prueba gratis. Pulsa \"No puedo\" para usar otro."],
  ["I can't get it", "Não consigo", "No puedo"],
  ["Insert your API key here (API Keys are stored on your device)", "Insira sua chave de API aqui (as chaves ficam salvas no seu aparelho)", "Introduce tu clave de API aquí (las claves se guardan en tu dispositivo)"],
  ["Open the key page", "Abrir a página da chave", "Abrir la página de la clave"],
  ["Aquari Select does not mean that you need a plan to use it.", "Aquari Select não significa que você precisa de um plano para usar.", "Aquari Select no significa que necesites un plan para usarlo."]
];
const PATTERNS: [RegExp, string, string][] = [
  [/^(.+) context · (.+) \/ 1M out$/, "$1 de contexto · $2 / 1M de saída", "$1 de contexto · $2 / 1M de salida"],
  [/^Search (\d+) models$/, "Buscar em $1 modelos", "Buscar en $1 modelos"],
  [/^1 chat imported$/, "1 chat importado", "1 chat importado"],
  [/^(\d+) chats imported$/, "$1 chats importados", "$1 chats importados"],
  [/^(\d+) chats restored$/, "$1 chats restaurados", "$1 chats restaurados"],
];
const SKIP = ".markdown, .bubble, .model-name, .share-title, textarea, script, style";
const ATTRS = ["placeholder", "aria-label", "data-tooltip", "title"];

const langOf = (setting: string) => {
  const l = setting === "Auto-detect" ? navigator.language : setting === "Português" ? "pt" : setting === "Español" ? "es" : "en";
  return l.startsWith("pt") ? 1 : l.startsWith("es") ? 2 : 0;
};
const dict = new Map(ROWS.map((r) => [r[0], r]));
let lang = 0;

export function t(text: string): string {
  if (!lang) return text;
  const key = text.trim().replace(/\u2019/g, "'");
  const hit = dict.get(key)?.[lang];
  if (hit) return text.replace(text.trim(), () => hit);
  for (const p of PATTERNS) if (p[0].test(key)) return text.replace(text.trim(), () => key.replace(p[0], p[lang]));
  return text;
}

function visit(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest(SKIP)) return;
    const next = t(node.nodeValue || "");
    if (next !== node.nodeValue) node.nodeValue = next;
  } else if (node instanceof Element) {
    for (const a of ATTRS) {
      const v = node.getAttribute(a);
      if (v && t(v) !== v) node.setAttribute(a, t(v));
    }
    node.childNodes.forEach(visit);
  }
}

/** Call once the saved settings are loaded. Changing the language reloads the page. */
export function startTranslation() {
  const setting = data.get().settings.language;
  lang = langOf(setting);
  data.sub(() => {
    const now = data.get().settings.language;
    if (now !== setting && langOf(now) !== lang) flush().then(() => location.reload());
  });
  if (!lang) return;
  document.documentElement.lang = lang === 1 ? "pt-BR" : "es";
  visit(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "childList") m.addedNodes.forEach(visit);
      else visit(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
