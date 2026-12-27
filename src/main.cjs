const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, powerMonitor, screen, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { lerEndereco, mesmaOrigem, podeAbrirFora } = require("./endereco.cjs");
const { textos } = require("./textos.cjs");

if (process.env.HYDRA_PERFIL && !app.isPackaged) app.setPath("userData", process.env.HYDRA_PERFIL);
// Só o instalado usa a identidade: em desenvolvimento o Windows ligaria o ícone do Electron a ela.
app.setAppUserModelId(app.isPackaged ? "space.fullstek.hydraos" : "space.fullstek.hydraos.dev");

const ICONE = path.join(__dirname, "icone.png");
const PAGINA = path.join(__dirname, "conectar.html");
const PERMITIDO = new Set(["notifications", "media", "clipboard-sanitized-write", "fullscreen"]);
const MINUTO = 60 * 1000;

const arquivo = () => path.join(app.getPath("userData"), "hydra.json");
let ajustes = {};
let janela, bandeja, saindo = false, atualizacaoPronta = null, escondidaDesde = null;

function guardar(mudanca) {
  ajustes = { ...ajustes, ...mudanca };
  // Grava ao lado e troca: uma queda de energia não deixa o arquivo pela metade.
  fs.writeFileSync(`${arquivo()}.novo`, JSON.stringify(ajustes));
  fs.renameSync(`${arquivo()}.novo`, arquivo());
}

const t = () => textos(app.getLocale());
const doServidor = (url) => mesmaOrigem(url, ajustes.servidor);
const abrirFora = (url) => { if (podeAbrirFora(url)) void shell.openExternal(url); };

function mostrar() {
  if (janela.isMinimized()) janela.restore();
  janela.show();
  janela.focus();
}

const paginaLocal = (tela) => janela.loadFile(PAGINA, { query: { tela, servidor: ajustes.servidor ? new URL(ajustes.servidor).host : "" } });
const abrirServidor = (caminho = "/") => janela.loadURL(ajustes.servidor + caminho).catch(() => {});

async function conectar(texto) {
  const { origem, caminho } = lerEndereco(texto);
  let saude;
  try {
    saude = await (await session.defaultSession.fetch(`${origem}/api/health`, { signal: AbortSignal.timeout(10_000) })).json();
  } catch {
    throw new Error("resposta");
  }
  if (typeof saude?.deploymentMode !== "string" || typeof saude?.status !== "string") throw new Error("resposta");
  guardar({ servidor: origem });
  void abrirServidor(caminho);
}

/** Só a tela de conexão, que vem dentro do aplicativo, pode dar ordens. */
const daTelaLocal = (evento) => evento.senderFrame?.url.startsWith("file:") === true;

ipcMain.handle("conectar", async (evento, texto) => {
  if (!daTelaLocal(evento)) return { ok: false, motivo: "invalido" };
  try {
    await conectar(texto);
    return { ok: true };
  } catch (erro) {
    return { ok: false, motivo: erro.message };
  }
});
ipcMain.handle("tentar", (evento) => { if (daTelaLocal(evento) && ajustes.servidor) void abrirServidor(); });
ipcMain.handle("trocar", (evento) => { if (daTelaLocal(evento)) void paginaLocal("conectar"); });
ipcMain.on("mostrar", (evento) => { if (doServidor(evento.senderFrame?.url)) mostrar(); });

app.on("web-contents-created", (_evento, conteudo) => {
  conteudo.on("will-attach-webview", (evento) => evento.preventDefault());
  conteudo.setWindowOpenHandler(({ url }) => {
    // As conexões abrem uma janela vazia e só depois mandam ela para a página de login do serviço.
    if (!doServidor(url) && url !== "about:blank") {
      abrirFora(url);
      return { action: "deny" };
    }
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        width: 1100, height: 780, autoHideMenuBar: true, icon: ICONE, backgroundColor: "#0b0b0d",
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
      },
    };
  });
  conteudo.on("will-navigate", (evento) => {
    const principal = conteudo === janela?.webContents;
    if (doServidor(evento.url) || (!principal && evento.url.startsWith("https://"))) return;
    evento.preventDefault();
    abrirFora(evento.url);
  });
});

function montarBandeja() {
  const texto = t();
  const { openAtLogin } = app.getLoginItemSettings({ args: ["--oculto"] });
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: texto.abrir, click: mostrar },
    ...(atualizacaoPronta ? [{ label: `${texto.atualizar} (${atualizacaoPronta})`, click: reiniciarAtualizado }] : []),
    { type: "separator" },
    { label: texto.iniciar, type: "checkbox", checked: openAtLogin, click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, args: ["--oculto"] }) },
    { label: texto.trocar, click: () => { mostrar(); void paginaLocal("conectar"); } },
    { label: `${texto.versao} ${app.getVersion()}`, enabled: false },
    { type: "separator" },
    { label: texto.sair, click: () => app.quit() },
  ]));
}

/** Quem deixa o aplicativo ao lado do relógio quase nunca sai dele: a versão nova entra enquanto ninguém está olhando. */
function atualizarEscondido() {
  if (BrowserWindow.getAllWindows().some((aberta) => aberta.isVisible())) escondidaDesde = null;
  else escondidaDesde ??= Date.now();
  if (!atualizacaoPronta || !escondidaDesde || Date.now() - escondidaDesde < 10 * MINUTO) return;
  guardar({ voltarOculto: true });
  reiniciarAtualizado();
}

function reiniciarAtualizado() {
  saindo = true;
  require("electron-updater").autoUpdater.quitAndInstall(true, true);
}

function avisar(titulo, corpo, aoClicar) {
  const aviso = new Notification({ title: titulo, body: corpo, icon: ICONE });
  aviso.on("click", aoClicar);
  aviso.show();
}

function procurarAtualizacao() {
  if (!app.isPackaged) return;
  const { autoUpdater } = require("electron-updater");
  autoUpdater.on("error", () => {}); // Sem internet ou GitHub fora: tenta de novo mais tarde.
  autoUpdater.on("update-downloaded", ({ version }) => {
    if (atualizacaoPronta === version) return;
    atualizacaoPronta = version;
    montarBandeja();
    avisar(t().novaTitulo, t().novaTexto, reiniciarAtualizado);
  });
  const procurar = () => void autoUpdater.checkForUpdates().catch(() => {});
  procurar();
  setInterval(procurar, 6 * 60 * MINUTO);
  setInterval(atualizarEscondido, MINUTO);
}

/** O tamanho guardado, desde que ainda caiba em alguma tela ligada. */
function tamanhoGuardado() {
  const area = ajustes.janela;
  if (!area) return { width: 1360, height: 860 };
  const visivel = screen.getAllDisplays().some(({ workArea: tela }) =>
    area.x < tela.x + tela.width - 80 && area.x + area.width > tela.x + 80 && area.y >= tela.y - 10 && area.y < tela.y + tela.height - 80);
  return visivel ? area : { width: area.width, height: area.height };
}

/** A pessoa não está mais olhando: a página desliga o microfone. */
const ausente = () => janela?.webContents.send("ausente");

function criarJanela() {
  janela = new BrowserWindow({
    ...tamanhoGuardado(), minWidth: 380, minHeight: 560, show: false, title: "Hydra OS",
    backgroundColor: "#0b0b0d", autoHideMenuBar: true, icon: ICONE,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  if (ajustes.maximizada) janela.maximize();
  if (process.argv.includes("--oculto") || ajustes.voltarOculto) janela.hide(); else janela.show();
  if (ajustes.voltarOculto) guardar({ voltarOculto: false });
  janela.on("close", (evento) => {
    guardar({ janela: janela.getNormalBounds(), maximizada: janela.isMaximized() });
    if (saindo) return;
    evento.preventDefault();
    janela.hide();
    if (ajustes.jaExplicou) return;
    guardar({ jaExplicou: true });
    avisar(t().segue, t().segueTexto, mostrar);
  });
  janela.on("minimize", ausente);
  janela.on("hide", ausente);
  janela.webContents.on("did-fail-load", (_evento, codigo, _descricao, url, principal) => {
    // -3 é navegação trocada por outra, não falha.
    if (principal && codigo !== -3 && !url.startsWith("file:")) void paginaLocal("sem-conexao");
  });
  janela.webContents.on("render-process-gone", (_evento, { reason }) => {
    if (reason !== "clean-exit" && !saindo) setTimeout(() => (ajustes.servidor ? abrirServidor() : paginaLocal("conectar")), 1000);
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => { if (janela) mostrar(); });
  app.on("before-quit", () => { saindo = true; });
  void app.whenReady().then(() => {
    try { ajustes = JSON.parse(fs.readFileSync(arquivo(), "utf8")); } catch { ajustes = {}; }
    // Sem o nome do Electron: alguns serviços recusam o login em "navegador embutido".
    session.defaultSession.setUserAgent(session.defaultSession.getUserAgent().replace(/ (Electron|hydra-os-app|Hydra ?OS)\/\S+/g, ""));
    session.defaultSession.setPermissionCheckHandler((_conteudo, permissao, origem) => PERMITIDO.has(permissao) && doServidor(origem));
    session.defaultSession.setPermissionRequestHandler((conteudo, permissao, responder, detalhes) =>
      responder(PERMITIDO.has(permissao) && doServidor(detalhes.requestingUrl ?? conteudo.getURL())));
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "editMenu" }, { role: "viewMenu" }]));
    criarJanela();
    powerMonitor.on("lock-screen", ausente);
    powerMonitor.on("suspend", ausente);
    bandeja = new Tray(nativeImage.createFromPath(ICONE).resize({ width: 16, height: 16 }));
    bandeja.setToolTip("Hydra OS");
    bandeja.on("click", mostrar);
    montarBandeja();
    void (ajustes.servidor ? abrirServidor() : paginaLocal("conectar"));
    procurarAtualizacao();
  });
}
