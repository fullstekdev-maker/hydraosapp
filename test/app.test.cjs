// Abre o aplicativo de verdade contra um servidor de mentira.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { _electron } = require("playwright-core");

const abrir = (perfil) => _electron.launch({ executablePath: require("electron"), args: [path.join(__dirname, ".."), "--lang=pt-BR"], env: { ...process.env, HYDRA_PERFIL: perfil } });

async function ate(condicao, nome) {
  for (let i = 0; i < 80; i += 1) {
    if (await condicao()) return;
    await new Promise((pronto) => setTimeout(pronto, 100));
  }
  assert.fail(nome);
}

test("conecta, lembra o servidor, avisa e não deixa a página sair", { timeout: 90_000 }, async () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "hydra-app-"));
  const servidor = http.createServer((pedido, resposta) => {
    if (pedido.url === "/api/health") return resposta.setHeader("content-type", "application/json").end('{"status":"ok","deploymentMode":"authenticated"}');
    if (pedido.url === "/sw.js") return resposta.setHeader("content-type", "text/javascript").end("");
    resposta.setHeader("content-type", "text/html").end(`<title>Servidor</title><h1>${pedido.url}</h1><a id=fora href="http://exemplo.invalid/">fora</a>`);
  });
  await new Promise((pronto) => servidor.listen(0, "127.0.0.1", pronto));
  const endereco = `127.0.0.1:${servidor.address().port}`;
  let app = await abrir(perfil);
  try {
    let pagina = await app.firstWindow();
    await pagina.locator("#endereco").fill("http://exemplo.com");
    await pagina.locator("form button").click();
    await ate(async () => /https/.test(await pagina.locator("#erro").textContent()), "recusa http");

    await pagina.locator("#endereco").fill(`http://${endereco}/invite/abc`);
    await pagina.locator("form button").click();
    await pagina.locator("h1", { hasText: "/invite/abc" }).waitFor();

    const visto = await pagina.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      const registro = await navigator.serviceWorker.ready;
      const mensagem = new Promise((pronto) => navigator.serviceWorker.addEventListener("message", (evento) => pronto(evento.data)));
      const Original = window.Notification;
      let ultimo;
      window.Notification = class extends Original { constructor(...tudo) { super(...tudo); ultimo = this; } };
      await registro.showNotification("Tarefa pronta", { body: "x", data: { url: "/HYD/issues/1" } });
      ultimo.onclick();
      return { desktop: window.hydraDesktop, permissao: Original.permission, mensagem: await mensagem, node: typeof window.require + typeof window.process, ponte: typeof window.hydra, agente: navigator.userAgent };
    });
    assert.equal(visto.desktop, true);
    assert.equal(visto.permissao, "granted");
    assert.deepEqual(visto.mensagem, { type: "hydraos.open-notification", url: "/HYD/issues/1" });
    assert.equal(visto.node, "undefinedundefined");
    assert.equal(visto.ponte, "undefined");
    assert.doesNotMatch(visto.agente, /Electron|hydra/i);

    // O microfone da página desliga com este aviso: minimizada ou guardada na bandeja, ela ainda se acha visível.
    const saidas = () => pagina.evaluate(() => window.saidas);
    await pagina.evaluate(() => { window.saidas = 0; window.addEventListener("hydra-desktop-away", () => { window.saidas += 1; }); });
    assert.equal(await pagina.evaluate(() => window.hydraDesktopAway), true);
    const janela = await app.browserWindow(pagina);
    await janela.evaluate((aberta) => aberta.minimize());
    await ate(async () => (await saidas()) >= 1, "avisa ao minimizar");
    await janela.evaluate((aberta) => { aberta.restore(); aberta.show(); });
    const antes = await saidas();
    await janela.evaluate((aberta) => aberta.hide());
    await ate(async () => (await saidas()) > antes, "avisa ao ir para a bandeja");
    await janela.evaluate((aberta) => aberta.show());

    await pagina.evaluate(() => document.getElementById("fora").click());
    await new Promise((pronto) => setTimeout(pronto, 400));
    assert.match(pagina.url(), /\/invite\/abc$/);

    const janelas = app.windows().length;
    await pagina.evaluate(() => { window.open("file:///C:/Windows/win.ini"); window.open("http://exemplo.invalid/"); });
    await pagina.evaluate(() => { window.open("about:blank"); });
    await ate(() => app.windows().length === janelas + 1, "só a janela de login abre");

    const escondida = await app.evaluate(({ BrowserWindow }) => {
      const principal = BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id)[0];
      principal.close();
      return !principal.isDestroyed() && !principal.isVisible();
    });
    assert.equal(escondida, true, "fechar esconde");
    await app.close();

    app = await abrir(perfil);
    pagina = await app.firstWindow();
    await pagina.locator("h1", { hasText: "/" }).waitFor();
    assert.match(pagina.url(), new RegExp(endereco));
    await app.close();

    servidor.closeAllConnections();
    await new Promise((pronto) => servidor.close(pronto));
    app = await abrir(perfil);
    pagina = await app.firstWindow();
    await pagina.locator("#sem-conexao:not([hidden])").waitFor();
    assert.equal(await pagina.locator("#servidor").textContent(), endereco);
    await pagina.screenshot({ path: path.join(os.tmpdir(), "hydra-sem-conexao.png") });
    await pagina.locator("#trocar").click();
    await pagina.locator("#conectar:not([hidden])").waitFor();
    await pagina.screenshot({ path: path.join(os.tmpdir(), "hydra-conectar.png") });
  } finally {
    await app.close().catch(() => {});
    servidor.close();
  }
});
