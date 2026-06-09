import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Clipboard,
  ScrollView,
  Image,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Users, ListVideo, MessageSquare, Plus, Trash2, SkipForward, Copy, Play, Tv, Film } from 'lucide-react-native';
import { useIsFocused } from '@react-navigation/native';
import { RoomChat } from './RoomChat';
import { useRoomSync } from '../hooks/useRoomSync';
import { roomService } from '../services/roomService';
import { supabase } from '../../../lib/supabaseClient';

export type RootStackParamList = {
  Login: undefined;
  ProfileSetup: { isEditing?: boolean } | undefined;
  MainTabs: { scrollToRoom?: boolean } | undefined;
  NetflixWebView: { roomId: string };
  PrimeVideoWebView: { roomId: string };
  GoogleDriveInput: { roomId: string };
};

interface RoomScreenProps {
  navigation: any;
  activeRoomId: string | null;
  setActiveRoomId: (id: string | null) => void;
  onNavigateToLobby: () => void;
}

export const RoomScreen = ({
  navigation,
  activeRoomId,
  setActiveRoomId,
  onNavigateToLobby,
}: RoomScreenProps) => {
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'chat' | 'queue' | 'invite'>('chat');
  const [isCopied, setIsCopied] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const isFocused = useIsFocused();

  // Se não houver sala ativa, exibe um loader ou placeholder
  const roomId = activeRoomId || '';

  // Sincroniza chat, membros e fila da sala dinâmica
  const { messages, sendMessage, currentVideoUrl, queue, members, isSyncing } = useRoomSync(roomId);

  const videoUrl = currentVideoUrl || '';
  const isGoogleDrive = videoUrl.includes('drive.google.com');

  // User-Agent Desktop moderno para contornar DRM
  const desktopUserAgent =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36';

  // Injeção JS combinada: Cleanup do Google Drive e detector de final de vídeo
  const combinedInjectedScript = `
    (function() {
      // 1. Limpeza do Player do Google Drive
      const style = document.createElement('style');
      style.innerHTML = \`
        .ndfHFb-c4YZDc-Wrta0b-hq8yf,
        .ndfHFb-c4YZDc-i575ec,
        .ndfHFb-c4YZDc-n5o4gc,
        div[role="toolbar"],
        .drive-viewer-header,
        .drive-viewer-header-container,
        .drive-viewer-footer,
        .ndfHFb-c4YZDc-q3n5gc,
        .ndfHFb-c4YZDc-S9t24c,
        .ndfHFb-c4YZDc-V67aAc {
          display: none !important;
        }
        .ndfHFb-c4YZDc-aS2018-d4g7vc {
          top: 0 !important;
        }
        body {
          background-color: #000000 !important;
        }
      \`;
      document.head.appendChild(style);

      // 2. Interceptor de fim do vídeo para avanço automático
      function setupVideoListener() {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          if (video && !video.dataset.endedListenerAdded) {
            video.dataset.endedListenerAdded = 'true';
            video.addEventListener('ended', function() {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VIDEO_ENDED' }));
            });
            console.log('[NetTickPlayer] Listener do ended injetado com sucesso.');
          }
        });
      }
      setInterval(setupVideoListener, 1000);
    })();
    true;
  `;

  // Injeção simples de fim de vídeo para players gerais (Netflix, Prime, YouTube)
  const generalInjectedScript = `
    (function() {
      function setupVideoListener() {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          if (video && !video.dataset.endedListenerAdded) {
            video.dataset.endedListenerAdded = 'true';
            video.addEventListener('ended', function() {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VIDEO_ENDED' }));
            });
          }
        });
      }
      setInterval(setupVideoListener, 1000);
    })();
    true;
  `;

  useEffect(() => {
    if (!roomId) return;
    const checkCreator = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const room = await roomService.getRoom(roomId);
        if (room && room.created_by === user.id) {
          setIsCreator(true);
        }
      }
    };
    checkCreator();
  }, [roomId]);

  const copyRoomId = () => {
    Clipboard.setString(roomId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleNextVideo = async () => {
    setIsLoading(true);
    await roomService.nextInQueue(roomId);
    setIsLoading(false);
  };

  const handleRemoveFromQueue = async (itemId: string) => {
    await roomService.removeFromQueue(roomId, itemId);
  };

  const handleAddMedia = () => {
    navigation.navigate('GoogleDriveInput', { roomId });
  };

  const windowHeight = Dimensions.get('window').height;
  const playerHeight = windowHeight * 0.38;

  const showLoader = isSyncing || (videoUrl && isLoading);

  if (!activeRoomId) {
    return (
      <View className="flex-1 bg-slate-950 items-center justify-center p-6">
        <Users size={32} color="#475569" className="mb-3" />
        <Text className="text-white text-sm font-bold text-center">Nenhuma sala ativa</Text>
        <Text className="text-slate-500 text-xs text-center mt-1">
          Deslize o dedo para a esquerda para criar ou entrar em uma sala compartilha.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-950">
      {/* Player de Vídeo ou Seletores de Plataforma no Topo */}
      <View style={{ height: playerHeight }} className="relative bg-black border-b border-slate-900">
        {isFocused && videoUrl ? (
          <WebView
            source={{ uri: videoUrl }}
            userAgent={isGoogleDrive ? undefined : desktopUserAgent}
            injectedJavaScript={isGoogleDrive ? combinedInjectedScript : generalInjectedScript}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            sharedCookiesEnabled={true}
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback={true}
            originWhitelist={['*']}
            onLoadEnd={() => setIsLoading(false)}
            onMessage={(event) => {
              try {
                const data = JSON.parse(event.nativeEvent.data);
                if (data.type === 'VIDEO_ENDED') {
                  console.log('[RoomScreen] Evento de fim de vídeo capturado. Avançando...');
                  handleNextVideo();
                }
              } catch (err) {
                console.error('[RoomScreen] Erro ao decodificar mensagem do player:', err);
              }
            }}
            className="flex-1"
          />
        ) : (
          /* Seletores de Players na área do Player de Vídeo (quando vazio) */
          <View className="flex-1 items-center justify-center px-6 py-4 bg-slate-950">
            <Text className="text-white font-bold text-xs uppercase tracking-wider mb-4 text-slate-400">
              Escolha um reprodutor para enfileirar mídias:
            </Text>
            
            <View className="flex-row justify-around w-full px-2">
              <TouchableOpacity
                onPress={() => navigation.navigate('NetflixWebView', { roomId })}
                className="items-center bg-slate-900 border border-slate-800 rounded-2xl p-3 w-[28%] active:bg-slate-850"
                activeOpacity={0.8}
              >
                <View className="bg-rose-600/10 p-2 rounded-xl mb-1.5">
                  <Tv size={20} color="#f43f5e" />
                </View>
                <Text className="text-white text-[10px] font-black">Netflix</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate('PrimeVideoWebView', { roomId })}
                className="items-center bg-slate-900 border border-slate-800 rounded-2xl p-3 w-[28%] active:bg-slate-850"
                activeOpacity={0.8}
              >
                <View className="bg-sky-600/10 p-2 rounded-xl mb-1.5">
                  <Tv size={20} color="#0ea5e9" />
                </View>
                <Text className="text-white text-[10px] font-black">Prime Video</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate('GoogleDriveInput', { roomId })}
                className="items-center bg-slate-900 border border-slate-800 rounded-2xl p-3 w-[28%] active:bg-slate-850"
                activeOpacity={0.8}
              >
                <View className="bg-emerald-600/10 p-2 rounded-xl mb-1.5">
                  <Film size={20} color="#10b981" />
                </View>
                <Text className="text-white text-[10px] font-black">Google Drive</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {showLoader && (
          <View className="absolute inset-0 items-center justify-center bg-black/95">
            <ActivityIndicator size="large" color="#f43f5e" />
            <Text className="text-slate-400 text-xs mt-3">Carregando Player...</Text>
          </View>
        )}
      </View>

      {/* Seletor de Abas Secundárias (Chat vs Fila vs Convidar) */}
      <View className="flex-row bg-slate-950 border-b border-slate-900">
        <TouchableOpacity
          onPress={() => setActiveTab('chat')}
          className={`flex-1 flex-row items-center justify-center py-3.5 border-b-2 ${
            activeTab === 'chat' ? 'border-rose-600 bg-slate-900/20' : 'border-transparent'
          }`}
        >
          <MessageSquare size={14} color={activeTab === 'chat' ? '#f43f5e' : '#64748b'} />
          <Text
            className={`text-xs font-extrabold ml-1.5 ${
              activeTab === 'chat' ? 'text-white' : 'text-slate-500'
            }`}
          >
            Chat
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('queue')}
          className={`flex-1 flex-row items-center justify-center py-3.5 border-b-2 ${
            activeTab === 'queue' ? 'border-rose-600 bg-slate-900/20' : 'border-transparent'
          }`}
        >
          <ListVideo size={14} color={activeTab === 'queue' ? '#f43f5e' : '#64748b'} />
          <Text
            className={`text-xs font-extrabold ml-1.5 ${
              activeTab === 'queue' ? 'text-white' : 'text-slate-500'
            }`}
          >
            Fila ({queue.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('invite')}
          className={`flex-1 flex-row items-center justify-center py-3.5 border-b-2 ${
            activeTab === 'invite' ? 'border-rose-600 bg-slate-900/20' : 'border-transparent'
          }`}
        >
          <Users size={14} color={activeTab === 'invite' ? '#f43f5e' : '#64748b'} />
          <Text
            className={`text-xs font-extrabold ml-1.5 ${
              activeTab === 'invite' ? 'text-white' : 'text-slate-500'
            }`}
          >
            Convidar ({members.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Conteúdo da Aba Secundária Ativa */}
      <View className="flex-1 bg-slate-950">
        {activeTab === 'chat' && (
          <RoomChat messages={messages} onSendMessage={sendMessage} />
        )}

        {activeTab === 'queue' && (
          <View className="flex-1 px-4 py-3">
            <View className="flex-row items-center justify-between mb-4 pb-3 border-b border-slate-900">
              <Text className="text-white text-xs font-extrabold uppercase tracking-wider text-slate-400">Fila de Reprodução</Text>
              
              <View className="flex-row items-center">
                <TouchableOpacity
                  onPress={handleNextVideo}
                  disabled={queue.length === 0}
                  className="flex-row items-center bg-slate-900 border border-slate-800 rounded-full px-3 py-1.5 mr-2 disabled:opacity-50"
                  activeOpacity={0.7}
                >
                  <SkipForward size={12} color="#ffffff" />
                  <Text className="text-white text-[10px] font-extrabold ml-1.5">Pular</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleAddMedia}
                  className="flex-row items-center bg-rose-600 rounded-full px-3 py-1.5"
                  activeOpacity={0.8}
                >
                  <Plus size={12} color="#ffffff" />
                  <Text className="text-white text-[10px] font-extrabold ml-1.5">Adicionar</Text>
                </TouchableOpacity>
              </View>
            </View>

            {queue.length === 0 ? (
              <View className="flex-1 items-center justify-center py-10">
                <Text className="text-slate-600 text-xs text-center leading-5 font-medium">
                  Fila vazia.{'\n'}Selecione uma plataforma acima para enfileirar vídeos.
                </Text>
              </View>
            ) : (
              <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                {queue.map((item, index) => {
                  const isPlayingNow = index === 0 && videoUrl === item.url;
                  
                  let badgeColor = 'bg-emerald-950 border-emerald-800 text-emerald-400';
                  if (item.source === 'netflix') badgeColor = 'bg-rose-990 border-rose-900 text-rose-500';
                  if (item.source === 'prime') badgeColor = 'bg-sky-950 border-sky-900 text-sky-400';

                  return (
                    <View
                      key={item.id}
                      className={`flex-row items-center justify-between p-3.5 rounded-2xl mb-2.5 border ${
                        isPlayingNow
                          ? 'bg-rose-950/25 border-rose-600/50'
                          : 'bg-slate-900 border-slate-850'
                      }`}
                    >
                      <View className="flex-1 pr-3">
                        <View className="flex-row items-center mb-1">
                          <View className={`px-2 py-0.5 rounded-md border ${badgeColor} mr-2`}>
                            <Text className="text-[8px] font-black uppercase tracking-wider">{item.source}</Text>
                          </View>
                          {isPlayingNow && (
                            <Text className="text-rose-500 text-[9px] font-black uppercase tracking-widest">
                              • Tocando Agora
                            </Text>
                          )}
                        </View>
                        <Text className="text-white text-xs font-extrabold leading-5" numberOfLines={1}>
                          {item.title}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleRemoveFromQueue(item.id)}
                        className="p-2 bg-slate-950/80 border border-slate-850 rounded-full"
                        activeOpacity={0.7}
                      >
                        <Trash2 size={12} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        {activeTab === 'invite' && (
          <ScrollView className="flex-1 px-4 py-3" showsVerticalScrollIndicator={false}>
            {/* Código de Convite da Sala */}
            <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2 ml-1">Convidar Pessoas</Text>
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-5 mb-6">
              <Text className="text-slate-400 text-[10px] leading-4 mb-4">
                Envie o código abaixo para que outras pessoas entrem na sua sessão sincronizada do NetTick e participem da chamada.
              </Text>
              
              <View className="flex-row items-center bg-slate-950 border border-slate-850 rounded-2xl p-3 mb-2 justify-between">
                <Text className="text-white text-sm font-black select-text" numberOfLines={1}>
                  {roomId}
                </Text>
                <TouchableOpacity
                  onPress={copyRoomId}
                  className="bg-rose-600 active:bg-rose-700 rounded-xl px-3 py-1.5 flex-row items-center"
                  activeOpacity={0.8}
                >
                  <Copy size={12} color="#ffffff" />
                  <Text className="text-white text-[10px] font-bold ml-1.5">
                    {isCopied ? 'Copiado!' : 'Copiar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Participantes Online na Sala */}
            <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2 ml-1">Participantes Online ({members.length})</Text>
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-4">
              {members.length === 0 ? (
                <Text className="text-slate-500 text-xs text-center py-4">Nenhum participante na sala.</Text>
              ) : (
                <View className="space-y-3">
                  {members.map((member) => (
                    <View key={member.id} className="flex-row items-center justify-between py-2 border-b border-slate-850/60 last:border-b-0">
                      <View className="flex-row items-center">
                        {member.avatar_url ? (
                          <Image source={{ uri: member.avatar_url }} className="w-9 h-9 rounded-full bg-slate-950" />
                        ) : (
                          <View className="w-9 h-9 rounded-full bg-slate-800" />
                        )}
                        <View className="ml-3">
                          <Text className="text-white text-xs font-extrabold">{member.username}</Text>
                          <Text className="text-[9px] text-emerald-500 font-semibold mt-0.5">Participando da Sessão</Text>
                        </View>
                      </View>
                      <View className="w-2 h-2 bg-emerald-500 rounded-full border border-slate-950" />
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
};
