// O que a pessoa digita vira o endereço de um servidor, ou um erro.
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

function lerEndereco(texto) {
  const digitado = String(texto).trim();
  if (!digitado) throw new Error("vazio");
  let url;
  try {
    const semEsquema = !/^[a-z][a-z0-9+.-]*:\/\//i.test(digitado);
    url = new URL(semEsquema ? `${/^(localhost|127\.0\.0\.1)([:/]|$)/i.test(digitado) ? "http" : "https"}://${digitado}` : digitado);
  } catch {
    throw new Error("invalido");
  }
  if (url.username || url.password) throw new Error("invalido");
  // Sem https a senha viajaria aberta. Só o próprio computador é exceção.
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOCAL.has(url.hostname))) throw new Error("https");
  // Quem cola o link de convite continua no convite.
  return { origem: url.origin, caminho: /^\/invite\/[\w-]+$/.test(url.pathname) ? url.pathname : "/" };
}

function mesmaOrigem(url, origem) {
  try {
    return Boolean(origem) && new URL(url).origin === origem;
  } catch {
    return false;
  }
}

/** Só isto pode sair do aplicativo para o navegador ou o e-mail do computador. */
const podeAbrirFora = (url) => /^(https:\/\/|mailto:)/i.test(url);

module.exports = { lerEndereco, mesmaOrigem, podeAbrirFora };
