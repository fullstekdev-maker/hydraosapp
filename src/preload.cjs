const { contextBridge, ipcRenderer } = require("electron");

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("hydra", {
    conectar: (endereco) => ipcRenderer.invoke("conectar", endereco),
    tentar: () => ipcRenderer.invoke("tentar"),
    trocar: () => ipcRenderer.invoke("trocar"),
  });
} else {
  // A página vem do servidor da empresa: ela só pode pedir que a janela apareça.
  contextBridge.executeInMainWorld({
    args: [() => ipcRenderer.send("mostrar")],
    func: (mostrar) => {
      Object.defineProperty(window, "hydraDesktop", { value: true });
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
