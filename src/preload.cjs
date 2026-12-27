const { contextBridge, ipcRenderer } = require("electron");

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("hydra", {
    conectar: (endereco) => ipcRenderer.invoke("conectar", endereco),
    tentar: () => ipcRenderer.invoke("tentar"),
    trocar: () => ipcRenderer.invoke("trocar"),
  });
} else {
  // A página vem do servidor da empresa: ela só pode pedir que a janela apareça e saber que a pessoa saiu.
  contextBridge.executeInMainWorld({
    args: [() => ipcRenderer.send("mostrar"), (sair) => { ipcRenderer.on("ausente", () => sair()); }],
    func: (mostrar, aoSair) => {
      Object.defineProperty(window, "hydraDesktop", { value: true });
      // Escondida, a janela continua "visível" para a página. Este aviso desliga o microfone.
      Object.defineProperty(window, "hydraDesktopAway", { value: true });
      aoSair(() => window.dispatchEvent(new Event("hydra-desktop-away")));
      if (!("ServiceWorkerRegistration" in window)) return;
      // Neste aplicativo o aviso pedido ao service worker derruba a página. O aviso direto funciona.
      ServiceWorkerRegistration.prototype.showNotification = async function (titulo, opcoes = {}) {
        const aviso = new Notification(titulo, { body: opcoes.body, tag: opcoes.tag, icon: opcoes.icon });
        aviso.onclick = () => {
          mostrar();
          const url = opcoes.data?.url;
          navigator.serviceWorker.dispatchEvent(new MessageEvent("message", {
            data: { type: "hydraos.open-notification", url: typeof url === "string" && /^\/(?!\/)/.test(url) ? url : "/" },
          }));
        };
      };
    },
  });
}
