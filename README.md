# Emissor MDF-e

Aplicação web para MDF-e rodoviário com importação de XML de NF-e. A página principal usa `emissor-mdfe-versao103.html`. As chamadas à API NS passam por uma função do Netlify quando a aplicação está publicada.

## Publicar no Netlify

1. Envie os arquivos deste projeto para um repositório Git e importe-o no Netlify em **Add new project → Import an existing project**.
2. O arquivo `netlify.toml` define o comando `npm run build`, a pasta de publicação `dist` e a pasta das funções `netlify/functions`.
3. Faça o deploy. Abra o endereço HTTPS fornecido pelo Netlify. O caminho `/health` exibe o diagnóstico da função.
4. Informe seu token da NS na página e comece em **Homologação**. Revise os dados e o JSON antes de emitir.

O deploy precisa incluir as funções. Arrastar somente `dist` para a interface de upload publica apenas a página, sem a integração com a API. Para publicação manual com funções, use o Netlify CLI a partir da raiz do projeto.

## Executar localmente

Instale Node.js 18 ou superior. Execute `npm start` e abra `http://localhost:3000`. Para gerar os arquivos estáticos, execute `npm run build`. Para os testes locais da função, execute `npm test`.

## Uso

Importe um XML de NF-e ou preencha os campos manualmente. Confira os dados da carga, do veículo e do condutor. Gere e revise o JSON. Use os botões para emitir, consultar o recibo e baixar os documentos. A emissão em produção exige confirmação por segundo clique. O token é informado na sessão da página e enviado à API NS durante as operações.

Os testes locais não emitem documentos nem verificam credenciais reais. A integração efetiva depende de token válido e disponibilidade da API NS. Se uma emissão retornar erro de comunicação, consulte o status antes de tentar novamente.
