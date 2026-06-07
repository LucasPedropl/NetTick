# Arquitetura e Estrutura do Projeto - NetTick

Este documento descreve a organização arquitetural planejada para o aplicativo **NetTick**, um app mobile exclusivo para casal para assistir mídias sincronizadas (Netflix, YouTube, Google Drive, Galeria) com chat integrado.

## Stack Tecnológica

1. **Frontend Mobile**: React Native com Expo (TypeScript).
2. **Estilização**: Tailwind CSS (via NativeWind v4) + Componentes estilizados com classes Utilitárias.
3. **Gerenciamento de Estado & Backend**: Supabase (Autenticação, Storage para galeria, e Banco de Dados em tempo real para sincronização).
4. **Comunicação em Tempo Real**: Supabase Realtime Channels (Broadcast e Presence).

---

## Estrutura de Diretórios Planejada

Seguindo o padrão de **Clean Architecture** e **Domain Driven Design (DDD)** adaptado para React Native, o projeto será estruturado por features no diretório `src/features/`.

```
c:/codigo/pessoal/NetTick/
├── assets/               # Imagens, fontes e ícones globais do app
├── docs/                 # Documentação técnica e de arquitetura do projeto
│   └── architecture_and_structure.md
├── src/
│   ├── components/       # Componentes de UI globais e reutilizáveis (Dumb)
│   │   └── ui/           # Botões, inputs, cards genéricos
│   ├── features/         # Módulos encapsulados de regras de negócio
│   │   ├── auth/         # Autenticação (Login do casal via Supabase)
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   └── services/
│   │   └── room/         # Sessões de vídeo compartilhado em tempo real
│   │       ├── components/
│   │       │   ├── NetflixPlayer.tsx  # WebView customizada com injeção de JS para Netflix
│   │       │   ├── VideoPlayer.tsx    # Player para arquivos mp4 (Google Drive/Galeria)
│   │       │   ├── YouTubePlayer.tsx  # Player nativo/iframe para YouTube
│   │       │   └── RoomChat.tsx       # Componente do Chat efêmero
│   │       ├── hooks/
│   │       │   ├── useNetflixControl.ts  # Controladores e injetores de estado para WebView
│   │       │   └── useRoomSync.ts        # Hook para escutar/enviar ações via Supabase Realtime
│   │       └── services/
│   │           └── roomService.ts        # Chamadas de API/Database da sala
│   ├── lib/              # Inicialização de bibliotecas externas
│   │   └── supabaseClient.ts  # Cliente configurado do Supabase
│   ├── styles/           # Configuração de temas e CSS global
│   │   └── global.css
│   └── utils/            # Funções utilitárias puras e helpers
├── App.tsx               # Ponto de entrada do aplicativo (Expo AppEntry)
├── app.json              # Configuração global do Expo (EAS, permissões, splashscreen)
├── package.json          # Dependências e scripts do Node.js
└── tsconfig.json         # Configuração do compilador TypeScript
```

---

## Fluxo de Sincronização do Player (Netflix / Mídia)

Para sincronizar o player entre os dois dispositivos sem a necessidade de processamento pesado no servidor:

```mermaid
sequenceDiagram
    participant App A (Pedro)
    participant Supabase Realtime
    participant App B (Namorada)

    Note over App A: Pedro clica em "Play" na Netflix WebView
    App A->>Supabase Realtime: Broadcast Event: "PLAY" (timestamp: 01:23)
    Supabase Realtime->>App B: Broadcast Event: "PLAY" (timestamp: 01:23)
    Note over App B: Injeta JavaScript na WebView para dar Play em 01:23
```

1. **Captura de Evento**: A WebView injeta um script JavaScript na página da Netflix que escuta eventos do player de vídeo HTML5 da Netflix (escutando mudanças nos estados `play`, `pause`, `seeking`).
2. **Propagação**: Quando um evento é disparado no celular de quem está controlando a sala, o hook `useRoomSync` envia um evento de *Broadcast* via canal do Supabase Realtime contendo a ação (PLAY, PAUSE, SEEK) e o tempo atual do vídeo.
3. **Execução**: O celular do parceiro recebe a mensagem do Broadcast e injeta um comando JavaScript na sua própria WebView executando a mesma ação de reprodução e buscando o tempo exato para garantir que ambos estejam assistindo ao mesmo frame.

---

## Estrutura do Banco de Dados no Supabase

### Tabela: `rooms`
Armazena o estado das salas de exibição ativas.
* `id`: `uuid` (Primary Key)
* `created_at`: `timestamp`
* `created_by`: `uuid` (Fk para auth.users)
* `current_video_url`: `text` (URL do vídeo atual sendo exibido)
* `current_video_source`: `text` (Ex: 'netflix', 'youtube', 'drive')
* `is_playing`: `boolean`
* `current_time`: `float` (Último tempo de sincronização conhecido)

*Nota: O chat não utilizará tabelas permanentes. Mensagens de texto serão transmitidas puramente através do canal Realtime Broadcast na sala ativa, garantindo privacidade e efemeridade.*
