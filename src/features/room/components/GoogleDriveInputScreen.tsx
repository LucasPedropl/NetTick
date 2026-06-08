import React, { useState } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { ArrowLeft, Film, HelpCircle, Link2, Compass } from 'lucide-react-native';

import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from './RoomScreen';
import { roomService } from '../services/roomService';

type GoogleDriveInputScreenProps = StackScreenProps<RootStackParamList, 'GoogleDriveInput'>;

export const GoogleDriveInputScreen = ({ route, navigation }: GoogleDriveInputScreenProps) => {
  const { roomId } = route.params;

  const [driveUrl, setDriveUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // User-Agent de Safari no macOS para burlar bloqueio de login do Google ("navegador não seguro")
  const desktopUserAgent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2.1 Safari/605.1.15';

  // Script que monitora ativamente se um arquivo de vídeo do Drive foi aberto (útil para Single Page Application)
  const driveInterceptorScript = `
    (function() {
      function checkDriveSelection() {
        const url = window.location.href;
        
        // Caso A: O navegador de fato mudou a URL principal para o arquivo
        if (url.includes('/file/d/') && !url.includes('/preview')) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VIDEO_SELECTED', url: url }));
          return;
        }

        // Caso B: O visualizador abriu em um lightbox (modal / iframe) do Drive Desktop
        const iframe = document.querySelector('iframe[src*="/file/d/"]');
        if (iframe) {
          const src = iframe.getAttribute('src');
          if (src && !src.includes('/preview')) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VIDEO_SELECTED', url: src }));
            return;
          }
        }
        
        const link = document.querySelector('a[href*="/file/d/"]');
        if (link) {
          const href = link.getAttribute('href');
          if (href && !href.includes('/preview')) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VIDEO_SELECTED', url: href }));
            return;
          }
        }
      }

      // Roda a validação a cada 600ms
      setInterval(checkDriveSelection, 600);
    })();
    true;
  `;

  /**
   * Extrai o ID do arquivo de vídeo do Google Drive a partir da URL.
   */
  const extractDriveFileId = (url: string): string | null => {
    const fileDRegex = /\/file\/d\/([a-zA-Z0-9_-]+)/;
    const queryIdRegex = /[?&]id=([a-zA-Z0-9_-]+)/;

    const matchD = url.match(fileDRegex);
    if (matchD && matchD[1]) return matchD[1];

    const matchQuery = url.match(queryIdRegex);
    if (matchQuery && matchQuery[1]) return matchQuery[1];

    return null;
  };

  /**
   * Adiciona o vídeo colado à fila da sala no Supabase.
   */
  const handleStartRoom = async () => {
    if (!driveUrl.trim()) {
      setErrorMessage('Por favor, insira o link do seu vídeo.');
      return;
    }

    const fileId = extractDriveFileId(driveUrl);
    if (!fileId) {
      setErrorMessage('Link inválido. Certifique-se de que é um link válido do Google Drive.');
      return;
    }

    setErrorMessage(null);
    setIsUpdating(true);
    const embedUrl = `https://drive.google.com/file/d/${fileId}/preview`;
    const title = videoTitle.trim() || 'Vídeo do Google Drive';
    
    // Adiciona o vídeo à fila da sala
    const success = await roomService.addToQueue(roomId, embedUrl, title, 'drive');
    setIsUpdating(false);

    if (success) {
      navigation.navigate('MainTabs');
    } else {
      setErrorMessage('Erro ao sincronizar na fila do banco. Tente novamente.');
    }
  };

  /**
   * Monitora a navegação no Google Drive para detectar seleção de vídeo.
   */
  const handleWebViewNavigation = async (navState: any) => {
    const { url } = navState;

    if (url.includes('/file/d/') && !url.includes('/preview')) {
      const fileId = extractDriveFileId(url);
      if (fileId) {
        console.log('[GoogleDriveInputScreen] Vídeo selecionado no navegador. ID:', fileId);
        setIsBrowsing(false);
        setIsUpdating(true);
        const embedUrl = `https://drive.google.com/file/d/${fileId}/preview`;

        // Adiciona à fila da sala
        const success = await roomService.addToQueue(roomId, embedUrl, 'Vídeo do Drive (Navegador)', 'drive');
        setIsUpdating(false);

        if (success) {
          navigation.navigate('MainTabs');
        } else {
          setErrorMessage('Não foi possível adicionar o vídeo à fila. Verifique a conexão.');
        }
      }
    }
  };

  /**
   * Monitora mensagens enviadas pelo JavaScript injetado na WebView.
   */
  const handleWebViewMessage = async (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'VIDEO_SELECTED' && data.url) {
        const fileId = extractDriveFileId(data.url);
        if (fileId) {
          console.log('[GoogleDriveInputScreen] Vídeo detectado via JS! ID:', fileId);
          setIsBrowsing(false);
          setIsUpdating(true);
          const embedUrl = `https://drive.google.com/file/d/${fileId}/preview`;

          // Adiciona à fila da sala
          const success = await roomService.addToQueue(roomId, embedUrl, 'Vídeo do Drive (Auto)', 'drive');
          setIsUpdating(false);

          if (success) {
            navigation.navigate('MainTabs');
          } else {
            setErrorMessage('Não foi possível adicionar o vídeo à fila. Verifique a conexão.');
          }
        }
      }
    } catch (err) {
      console.error('[GoogleDriveInputScreen] Erro ao analisar mensagem da WebView:', err);
    }
  };

  if (isBrowsing) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950">
        {/* Cabeçalho do Navegador */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950">
          <TouchableOpacity
            onPress={() => setIsBrowsing(false)}
            className="flex-row items-center bg-slate-900 px-3 py-1.5 rounded-full border border-slate-800"
            activeOpacity={0.7}
          >
            <ArrowLeft size={16} color="#ffffff" />
            <Text className="text-white text-xs font-semibold ml-2">Voltar</Text>
          </TouchableOpacity>
          <Text className="text-white font-bold text-sm">Navegador do Google Drive</Text>
          <View className="w-16" />
        </View>

        {/* WebView do Drive */}
        <WebView
          source={{ uri: 'https://drive.google.com/drive/my-drive' }}
          userAgent={desktopUserAgent}
          onNavigationStateChange={handleWebViewNavigation}
          injectedJavaScript={driveInterceptorScript}
          onMessage={handleWebViewMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          sharedCookiesEnabled={true}
          allowsInlineMediaPlayback={true}
          className="flex-1"
        />
      </SafeAreaView>
    );
  }

  if (isUpdating) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center">
        <ActivityIndicator size="large" color="#10b981" />
        <Text className="text-slate-300 font-semibold text-sm mt-4">Sincronizando fila...</Text>
        <Text className="text-slate-500 text-xs mt-1">Conectando o vídeo com a sala</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      {/* Cabeçalho */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-900 bg-slate-950">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="p-1 rounded-full bg-slate-900 border border-slate-800"
          activeOpacity={0.7}
        >
          <ArrowLeft size={20} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-white font-bold text-base">Google Drive</Text>
        <View className="w-8" />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView className="flex-1 px-6 pt-6" contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Introdução */}
          <View className="items-center my-6">
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-4 mb-4">
              <Film size={36} color="#10b981" />
            </View>
            <Text className="text-white text-2xl font-bold text-center">Vídeos do Google Drive</Text>
            <Text className="text-slate-400 text-sm mt-2 text-center leading-5">
              Adicione vídeos do Drive à fila de reprodução da sua sala. Quando terminar um, o próximo começará!
            </Text>
          </View>

          {/* Área Principal de Seleção */}
          <View className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl mb-6 overflow-hidden relative">
            <Text className="text-white font-bold text-lg mb-2">Acesso Rápido</Text>
            <Text className="text-slate-400 text-xs mb-5 leading-5">
              Navegue pelas suas pastas no Drive e selecione o arquivo para enfileirar na sala.
            </Text>

            <TouchableOpacity
              onPress={() => setIsBrowsing(true)}
              className="bg-emerald-500 active:bg-emerald-600 rounded-xl py-4 items-center flex-row justify-center mb-6"
              activeOpacity={0.8}
            >
              <Compass size={18} color="#020617" />
              <Text className="text-slate-950 font-bold text-base ml-2">Abrir Meu Google Drive</Text>
            </TouchableOpacity>

            <View className="flex-row items-center mb-6">
              <View className="flex-1 h-[1px] bg-slate-800" />
              <Text className="text-slate-500 text-[10px] px-3 font-extrabold uppercase tracking-wider">ou insira manualmente</Text>
              <View className="flex-1 h-[1px] bg-slate-800" />
            </View>

            <Text className="text-white font-semibold text-xs mb-2 ml-1">Título do Vídeo (Opcional):</Text>
            <TextInput
              className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-white text-sm focus:border-emerald-500 mb-4"
              placeholder="Ex: Filme do Casal, Aula 1, etc."
              placeholderTextColor="#64748b"
              value={videoTitle}
              onChangeText={setVideoTitle}
              autoCorrect={true}
            />

            <Text className="text-white font-semibold text-xs mb-2 ml-1">Link de compartilhamento:</Text>
            <View className="relative flex-row items-center mb-4">
              <View className="absolute left-4 z-10">
                <Link2 size={16} color="#64748b" />
              </View>
              <TextInput
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-4 py-3.5 text-white text-sm focus:border-emerald-500"
                placeholder="https://drive.google.com/file/d/..."
                placeholderTextColor="#64748b"
                value={driveUrl}
                onChangeText={(text) => {
                  setDriveUrl(text);
                  setErrorMessage(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>

            {errorMessage && (
              <View className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-4">
                <Text className="text-rose-400 text-xs font-semibold text-center">{errorMessage}</Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleStartRoom}
              className="bg-slate-950 active:bg-slate-900 border border-slate-800 rounded-xl py-3.5 items-center"
              activeOpacity={0.8}
            >
              <Text className="text-emerald-400 font-bold text-sm">Adicionar à Fila da Sala</Text>
            </TouchableOpacity>
          </View>

          {/* Instruções */}
          <View className="bg-slate-900/40 border border-slate-900 rounded-2xl p-4">
            <View className="flex-row items-center mb-3">
              <HelpCircle size={16} color="#64748b" />
              <Text className="text-slate-300 font-bold text-xs uppercase tracking-wider ml-2">Instrução importante:</Text>
            </View>
            <Text className="text-slate-400 text-xs leading-5">
              Certifique-se de que o arquivo no seu Google Drive está compartilhado com **"Qualquer pessoa com o link"** (como Leitor) para que todos na sala possam carregar o vídeo com sucesso.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
