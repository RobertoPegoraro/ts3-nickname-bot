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
mensagens em inglês.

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

Abra o arquivo `src/index.ts` e edite o objeto `CONFIG` no topo:

```ts
const CONFIG = {
  host: "IP_DO_SERVIDOR",      // IP ou domínio do servidor TS3
  queryport: 10011,            // Porta do ServerQuery (padrão: 10011)
  serverport: 9987,            // Porta de voz do servidor (padrão: 9987)
  username: "serveradmin",     // Usuário do ServerQuery
  password: "SENHA_QUERY",     // Senha do ServerQuery

  // ID do canal para onde mover usuários com apelido inválido.
  // Deixe como "" para expulsar do servidor (kick) em vez de mover.
  quarantineChannelId: "",

  // Intervalo em milissegundos para verificar todos os clientes online.
  // Necessário pois o TS3 não emite evento de troca de apelido.
  checkIntervalMs: 60_000,
};
```

### Como encontrar o ID do canal de quarentena

1. No TeamSpeak, clique com o botão direito no canal desejado
2. Clique em **Editar canal**
3. O ID aparece na barra de endereço ou no título da janela

---

## Instalação no servidor

### Pré-requisitos

- Node.js 18 ou superior
- Acesso SSH ao servidor
- Credenciais do ServerQuery do TS3 (usuário `serveradmin` ou query com permissões)

### Passo a passo

**1. Copie os arquivos para o servidor**

```bash
scp -r . usuario@IP_DO_SERVIDOR:/home/usuario/ts3-nickname-bot
```

**2. Instale as dependências**

```bash
npm install
```

**3. Configure o bot**

Edite `src/index.ts` com os dados do seu servidor (veja seção [Configuração](#configuração) acima).

**4. Teste se o bot conecta**

```bash
npm start
```

A saída esperada é:

```
Bot connected to TeamSpeak
```

Pressione `Ctrl+C` para parar após confirmar que conectou.

**5. Instale o PM2 para manter o bot rodando**

```bash
npm install -g pm2
```

**6. Inicie o bot com PM2**

```bash
pm2 start "npm start" --name ts3-bot
```

**7. Configure o PM2 para iniciar automaticamente após reboot**

```bash
pm2 save
pm2 startup
```

Execute o comando que o `pm2 startup` imprimir na tela (ele vai gerar um comando com `sudo` específico para o seu
sistema).

### Comandos úteis do PM2

```bash
pm2 status          # Ver se o bot está rodando
pm2 logs ts3-bot    # Ver os logs em tempo real
pm2 restart ts3-bot # Reiniciar o bot
pm2 stop ts3-bot    # Parar o bot
pm2 delete ts3-bot  # Remover o processo do PM2
```

---

## Como o bot funciona

1. Ao conectar, o bot fica escutando eventos do servidor em tempo real.
2. Quando um usuário entra (`clientconnect`), o apelido é verificado imediatamente.
3. A cada `checkIntervalMs` ms (padrão: 60 segundos), o bot verifica todos os clientes online — isso detecta usuários
   que trocaram o apelido após entrar.
4. Se o apelido for inválido, o bot:
    - Envia um **poke** (notificação popup) com aviso rápido
    - Envia uma **mensagem privada** com o formato correto e exemplos no idioma do usuário
    - **Move** o usuário para o canal de quarentena (se configurado) ou **expulsa** do servidor