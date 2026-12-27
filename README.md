# Hydra OS para computador

Aplicativo que abre o Hydra OS da sua empresa em uma janela própria, com avisos do sistema.

**[Baixar para Windows](https://github.com/fullstekdev-maker/hydraosapp/releases/latest/download/HydraOS-Setup.exe)**

1. Abra o `HydraOS-Setup.exe`. Se aparecer um aviso azul do Windows, clique em **Mais informações** e em **Executar assim mesmo**: o instalador ainda não tem assinatura digital.
2. Digite o endereço do Hydra OS que você recebeu, ou cole o link do convite.
3. Entre com a sua conta.

Ao fechar a janela, o aplicativo continua ao lado do relógio para avisar você. Para fechar de vez, clique nele com o botão direito e escolha **Sair**. Ele se atualiza sozinho.

No celular, abra o endereço no navegador e instale pela opção "Adicionar à tela inicial".

## Para quem desenvolve
- `npm ci`, `node node_modules/electron/install.js` e `npm start`.
- Testes: `npm test` e `npm run test:app`.
- Publicar: mudar a versão no `package.json`, criar a etiqueta `vX.Y.Z` e enviar.

© FULLSTEK SOLUÇÕES INTELIGENTES LTDA. Todos os direitos reservados.
