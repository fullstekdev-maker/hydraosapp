const pt = {
  abrir: "Abrir", trocar: "Trocar de servidor", iniciar: "Abrir junto com o computador", sair: "Sair",
  atualizar: "Reiniciar para atualizar", versao: "Versão",
  novaTitulo: "Atualização pronta", novaTexto: "Clique para reiniciar o Hydra OS na versão nova.",
  segue: "O Hydra OS continua aberto", segueTexto: "Ele fica ao lado do relógio para avisar você. Para fechar, clique nele com o botão direito e escolha Sair.",
};
const en = {
  abrir: "Open", trocar: "Change server", iniciar: "Open when the computer starts", sair: "Quit",
  atualizar: "Restart to update", versao: "Version",
  novaTitulo: "Update ready", novaTexto: "Click to restart Hydra OS on the new version.",
  segue: "Hydra OS is still open", segueTexto: "It stays next to the clock so it can notify you. To close it, right-click it and choose Quit.",
};
module.exports = { textos: (idioma) => (/^pt/i.test(idioma) ? pt : en) };
