# TS3 Nickname Bot

Bot para TeamSpeak 3 que verifica e aplica o padrão de apelido obrigatório no servidor. Quando um usuário entra com
apelido inválido, o bot notifica com uma mensagem no idioma do país do usuário e o expulsa ou move para um canal de
quarentena.

---

## Padrão de apelido

O apelido deve seguir o formato:

```
Nome - nick
```

O nome pode ter mais de uma palavra e o usuário pode ter quantos nicks quiser, separados por ` - `.

### Exemplos válidos

| Apelido                           | Observação                            |
|-----------------------------------|---------------------------------------|
| `João Silva - js`                 | Nome completo + um nick               |
| `Ana - Ana - AnaTS`               | Nome simples + dois nicks             |
| `Pedro - pedro - Pedro123 - [PD]` | Vários nicks com caracteres especiais |
| `Kim Cheolsu - cs - KimCS`        | Nome romanizado + nicks               |

### Exemplos inválidos

| Apelido         | Motivo                              |
|-----------------|-------------------------------------|
| `joaosilva`     | Sem separador ` - `                 |
| `João - `       | Nick vazio após o separador         |
| `- js`          | Nome não pode começar com traço     |
| `123 - js`      | Nome deve começar com letra         |
| `João Silva`    | Faltando ` - nick`                  |
| `js - João`     | Nome deve começar com maiúscula     |
| `joao - João`   | Nome deve começar com maiúscula     |

### Regras

- O **nome** deve começar com **letra maiúscula** e terminar com uma letra (acentos são aceitos). Pode ter espaços internos.
- O **separador** entre nome e nicks é sempre ` - ` (espaço, traço, espaço).
- Os **nicks** aceitam qualquer caractere que não seja espaço em branco (letras, números, símbolos, emojis, etc.).
- É obrigatório ter pelo menos um nick.

---

## Idiomas suportados

O bot detecta o país do usuário via TeamSpeak e envia as mensagens no idioma correspondente. Países não mapeados recebem
mensagens no idioma definido em `TS_DEFAULT_LANG` (padrão: inglês).

| Idioma              | Países                                                                                            |
|---------------------|---------------------------------------------------------------------------------------------------|
| Português (BR)      | Brasil                                                                                            |
| Português (PT)      | Portugal                                                                                          |
| Inglês              | EUA, Reino Unido, Austrália, Canadá, Nova Zelândia, Irlanda, África do Sul                        |
| Espanhol            | Espanha, México, Argentina, Colômbia, Peru, Venezuela, Chile, Uruguai, Equador, Bolívia, Paraguai |
| Coreano             | Coreia do Sul                                                                                     |
| Chinês Simplificado | China, Singapura                                                                                  |

---

## Configuração

Toda a configuração é feita via variáveis de ambiente. Copie o arquivo de exemplo e edite os valores:

```bash
cp .env.example .env
```

| Variável                  | Padrão      | Descrição                                                                          |
|---------------------------|-------------|------------------------------------------------------------------------------------|
| `TS_HOST`                 | `localhost` | IP ou domínio do servidor TS3                                                      |
| `TS_QUERY_PORT`           | `10011`     | Porta do ServerQuery                                                               |
| `TS_SERVER_PORT`          | `9987`      | Porta de voz do servidor                                                           |
| `TS_USER`                 | `serveradmin` | Usuário do ServerQuery                                                           |
| `TS_PASSWORD`             | —           | Senha do ServerQuery (**obrigatório**)                                             |
| `TS_QUARANTINE_CHANNEL_ID`| —           | ID do canal de quarentena. Vazio = expulsa do servidor (kick)                      |
| `TS_CHECK_INTERVAL_MS`    | `300000`    | Intervalo (ms) para verificar todos os clientes online. Padrão: 5 minutos          |
| `TS_DEFAULT_LANG`         | `BR`        | Idioma padrão para países não mapeados (`BR`, `PT`, `EN`, `ES`, `KR`, `ZH`)       |
| `API_KEY`                 | —           | Chave de autenticação da API HTTP (**obrigatório**)                                |
| `API_PORT`                | `3000`      | Porta da API HTTP                                                                  |

### Como encontrar o ID do canal de quarentena

1. No TeamSpeak, clique com o botão direito no canal desejado
2. Clique em **Editar canal**
3. O ID aparece na barra de endereço ou no título da janela

---

## Instalação

### Com Docker (recomendado)

**Pré-requisitos:** Docker e Docker Compose instalados.

**1. Clone o repositório**

```bash
git clone https://github.com/RobertoPegoraro/ts3-nickname-bot.git
cd ts3-nickname-bot
```

**2. Configure o arquivo `.env`**

```bash
cp .env.example .env
```

Edite o `.env` e preencha pelo menos `TS_HOST`, `TS_PASSWORD`, `API_KEY`. Também preencha TS_QUARANTINE_CHANNEL_ID com o ID do canal da Recepção.

**3. Suba o container**

```bash
docker compose up -d
```

O bot será compilado e iniciado automaticamente. Para ver os logs:

```bash
docker compose logs -f
```

**Outros comandos úteis**

```bash
docker compose restart   # Reiniciar o bot
docker compose stop      # Parar o bot
docker compose down      # Parar e remover o container
docker compose pull      # Atualizar a imagem base
```

---

### Sem Docker (Node.js + PM2)

**Pré-requisitos:** Node.js 18 ou superior.

**1. Clone o repositório**

```bash
git clone https://github.com/RobertoPegoraro/ts3-nickname-bot.git
cd ts3-nickname-bot
```

**2. Instale as dependências**

```bash
npm install
```

**3. Configure o arquivo `.env`**

```bash
cp .env.example .env
```

Edite o `.env` e preencha pelo menos `TS_HOST`, `TS_PASSWORD`, `API_KEY`. Também preencha TS_QUARANTINE_CHANNEL_ID com o ID do canal da Recepção.

**4. Compile o projeto**

```bash
npm run build
```

**5. Teste a conexão**

```bash
npm start
```

A saída esperada é:

```
API HTTP escutando na porta 3000
Bot conectado ao TeamSpeak
  host: 192.168.1.1:10011
  quarentena: desativada (kick)
  intervalo de verificação: 300000ms

=== Canais disponíveis ===
ID: 1      | Default Channel
...
=========================
```

Pressione `Ctrl+C` para parar após confirmar que conectou.

**6. Instale o PM2 para manter o bot rodando**

```bash
npm install -g pm2
```

**7. Inicie o bot com PM2**

```bash
pm2 start npm --name ts3-bot -- start
```

**8. Configure o PM2 para iniciar automaticamente após reboot**

```bash
pm2 save
pm2 startup
```

Execute o comando que o `pm2 startup` imprimir na tela (ele vai gerar um comando com `sudo` específico para o seu sistema).

**Comandos úteis do PM2**

```bash
pm2 status          # Ver se o bot está rodando
pm2 logs ts3-bot    # Ver os logs em tempo real
pm2 restart ts3-bot # Reiniciar o bot
pm2 stop ts3-bot    # Parar o bot
pm2 delete ts3-bot  # Remover o processo do PM2
```

---

## API HTTP

O bot expõe uma API HTTP simples para consultar os clientes online. Todas as requisições exigem o header `x-api-key` com o valor de `API_KEY`.

### `GET /clients`

Retorna a lista de clientes regulares conectados ao servidor.

```bash
curl -H "x-api-key: SUA_API_KEY" http://localhost:3000/clients
```

```json
[
  { "nick": "João Silva - js", "channel": "Canal Geral" },
  { "nick": "Ana - AnaTS",     "channel": "Canal de Voz" }
]
```

---

## Como o bot funciona

1. Ao conectar, o bot fica escutando eventos do servidor em tempo real.
2. Quando um usuário entra (`clientconnect`), o apelido é verificado imediatamente.
3. A cada `TS_CHECK_INTERVAL_MS` ms (padrão: 5 minutos), o bot verifica todos os clientes online — isso detecta usuários que trocaram o apelido após entrar.
4. Se o apelido for inválido, o bot:
   - Envia um **poke** (notificação popup) com aviso rápido
   - Envia uma **mensagem privada** com o formato correto e exemplos no idioma do usuário
   - **Move** o usuário para o canal de quarentena (se `TS_QUARANTINE_CHANNEL_ID` configurado) ou **expulsa** do servidor
