# Corre Aí

Registro de corridas a pé, no navegador e em um aplicativo Android.

## Publicar o aplicativo Android

1. Monte com `npx eas-cli build -p android --profile celular`.
2. Baixe o arquivo gerado para `public/corre-ai.apk`. Ele fica fora do git por causa do tamanho.
3. Publique o site. Sem esse arquivo a publicação para, para o botão "Baixar para Android" nunca ficar quebrado.

Para publicar só o site, use o mesmo arquivo que já está no ar em `/corre-ai.apk`.
