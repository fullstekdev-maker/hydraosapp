const pt = {
  titulo: "Conecte à sua empresa", ajuda: "Digite o endereço do Hydra OS ou cole o link do convite.", botao: "Conectar", conectando: "Conectando…", endereco: "Endereço",
  semTitulo: "Sem conexão", semAjuda: "Não consegui falar com", tentar: "Tentar de novo", trocar: "Trocar de servidor",
  vazio: "Digite o endereço.", invalido: "Esse endereço não parece certo.", https: "O endereço precisa começar com https.", resposta: "Não encontrei o Hydra OS nesse endereço.",
};
const en = {
  titulo: "Connect to your company", ajuda: "Type the Hydra OS address or paste the invite link.", botao: "Connect", conectando: "Connecting…", endereco: "Address",
  semTitulo: "No connection", semAjuda: "Could not reach", tentar: "Try again", trocar: "Change server",
  vazio: "Type the address.", invalido: "That address does not look right.", https: "The address must start with https.", resposta: "Could not find Hydra OS at that address.",
};
const textos = /^pt/i.test(navigator.language) ? pt : en;
document.documentElement.lang = textos === pt ? "pt-BR" : "en";
for (const item of document.querySelectorAll("[data-t]")) item.textContent = textos[item.dataset.t];

const consulta = new URLSearchParams(location.search);
const semConexao = consulta.get("tela") === "sem-conexao";
document.getElementById("conectar").hidden = semConexao;
document.getElementById("sem-conexao").hidden = !semConexao;
document.getElementById("servidor").textContent = consulta.get("servidor");

const campo = document.getElementById("endereco");
const erro = document.getElementById("erro");
const botao = document.querySelector("form button");
campo.setAttribute("aria-label", textos.endereco);
campo.value = consulta.get("servidor");
campo.addEventListener("input", () => { erro.textContent = ""; campo.removeAttribute("aria-invalid"); });
document.querySelector("form").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  botao.disabled = true;
  botao.textContent = textos.conectando;
  const { ok, motivo } = await window.hydra.conectar(campo.value);
  if (ok) return;
  botao.disabled = false;
  botao.textContent = textos.botao;
  erro.textContent = textos[motivo] ?? textos.resposta;
  campo.setAttribute("aria-invalid", "true");
  campo.focus();
});
document.getElementById("trocar").addEventListener("click", () => window.hydra.trocar());
document.getElementById("tentar").addEventListener("click", () => window.hydra.tentar());
if (semConexao) {
  addEventListener("online", () => window.hydra.tentar());
  setTimeout(() => window.hydra.tentar(), 15_000);
  document.getElementById("tentar").focus();
} else {
  campo.focus();
}
