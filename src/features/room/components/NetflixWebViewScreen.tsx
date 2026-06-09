import React, { useState, useRef } from 'react';
import { Text, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { ArrowLeft, Users2 } from 'lucide-react-native';
import { useIsFocused } from '@react-navigation/native';

import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from './RoomScreen';
import { roomService } from '../services/roomService';
import { activeRoomStorage } from '../services/activeRoomStorage';
import { returnToActiveRoom } from '../utils/returnToRoom';

type NetflixWebViewScreenProps = StackScreenProps<RootStackParamList, 'NetflixWebView'>;

export const NetflixWebViewScreen = ({ route, navigation }: NetflixWebViewScreenProps) => {
  const { roomId } = route.params;
  const [currentUrl, setCurrentUrl] = useState('https://www.netflix.com');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const webViewRef = useRef<WebView>(null);
  const isFocused = useIsFocused();

  // User-Agent Desktop moderno para burlar a restrição de DRM e verificar navegador
  const desktopUserAgent =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36';

  const handleAddToQueue = async () => {
    setIsUpdating(true);
    
    // Tenta extrair um título bacana ou usa um padrão amigável
    let title = 'Netflix';
    if (currentUrl.includes('/watch/')) {
      const match = currentUrl.match(/\/watch\/([0-9]+)/);
      title = match ? `Netflix - Filme #${match[1]}` : 'Netflix - Reprodução';
    } else if (currentUrl.includes('/title/')) {
      const match = currentUrl.match(/\/title\/([0-9]+)/);
      title = match ? `Netflix - Título #${match[1]}` : 'Netflix - Título';
    }

    await activeRoomStorage.set(roomId);

    const success = await roomService.addToQueue(roomId, currentUrl, title, 'netflix');
    setIsUpdating(false);

    if (success) {
      returnToActiveRoom(navigation);
    } else {
      console.error('[NetflixWebViewScreen] Erro ao adicionar à fila.');
    }
  };

  if (isUpdating) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center">
        <ActivityIndicator size="large" color="#f43f5e" />
        <Text className="text-slate-400 text-xs mt-3">Adicionando à fila da sala...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="p-1 rounded-full bg-slate-900 border border-slate-800"
          activeOpacity={0.7}
        >
          <ArrowLeft size={20} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-white font-bold text-base">Navegador Netflix</Text>
        <View className="w-8" />
      </View>

      <View className="flex-1 relative">
        {isFocused ? (
          <WebView
            ref={webViewRef}
            source={{ uri: 'https://www.netflix.com' }}
            userAgent={desktopUserAgent}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            sharedCookiesEnabled={true}
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback={true}
            originWhitelist={['*']}
            onLoadEnd={() => setIsLoading(false)}
            onNavigationStateChange={(navState) => {
              setCurrentUrl(navState.url);
            }}
            className="flex-1"
          />
        ) : (
          <View className="flex-1 bg-slate-950" />
        )}

        {isLoading && isFocused && (
          <View className="absolute inset-0 items-center justify-center bg-slate-950/80">
            <ActivityIndicator size="large" color="#f43f5e" />
            <Text className="text-slate-400 text-xs mt-3">Carregando Netflix...</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={handleAddToQueue}
          className="absolute bottom-6 right-6 bg-rose-600 active:bg-rose-700 flex-row items-center px-5 py-4.5 rounded-full shadow-2xl border border-rose-500/30"
          activeOpacity={0.85}
        >
          <Users2 size={20} color="#ffffff" />
          <Text className="text-white font-extrabold text-sm ml-2.5">
            Adicionar à Fila da Sala
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};
