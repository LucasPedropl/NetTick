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
import * as WebBrowser from 'expo-web-browser';
import { ArrowLeft, Film, HelpCircle, Link2, ExternalLink } from 'lucide-react-native';

import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from './RoomScreen';
import { roomService } from '../services/roomService';
import { activeRoomStorage } from '../services/activeRoomStorage';
import { returnToActiveRoom } from '../utils/returnToRoom';

type GoogleDriveInputScreenProps = StackScreenProps<RootStackParamList, 'GoogleDriveInput'>;

export const GoogleDriveInputScreen = ({ route, navigation }: GoogleDriveInputScreenProps) => {
  const { roomId } = route.params;

  const [driveUrl, setDriveUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);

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
   * Abre o Google Drive no navegador seguro do sistema (Chrome Custom Tabs / Safari).
   * O Google bloqueia login em WebViews embutidas — o navegador do sistema funciona.
   */
  const handleOpenDriveBrowser = async () => {
    setIsOpeningBrowser(true);
    setErrorMessage(null);

    try {
      await WebBrowser.openBrowserAsync('https://drive.google.com/drive/my-drive', {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        enableBarCollapsing: true,
      });
    } catch (err) {
      console.error('[GoogleDriveInputScreen] Erro ao abrir navegador do Drive:', err);
      setErrorMessage('Não foi possível abrir o navegador. Cole o link manualmente abaixo.');
    } finally {
      setIsOpeningBrowser(false);
    }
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

    await activeRoomStorage.set(roomId);

    const embedUrl = `https://drive.google.com/file/d/${fileId}/preview`;
    const title = videoTitle.trim() || 'Vídeo do Google Drive';

    const success = await roomService.addToQueue(roomId, embedUrl, title, 'drive');
    setIsUpdating(false);

    if (success) {
      returnToActiveRoom(navigation);
    } else {
      setErrorMessage('Erro ao sincronizar na fila do banco. Tente novamente.');
    }
  };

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
          <View className="items-center my-6">
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-4 mb-4">
              <Film size={36} color="#10b981" />
            </View>
            <Text className="text-white text-2xl font-bold text-center">Vídeos do Google Drive</Text>
            <Text className="text-slate-400 text-sm mt-2 text-center leading-5">
              Adicione vídeos do Drive à fila de reprodução da sua sala. Quando terminar um, o próximo começará!
            </Text>
          </View>

          <View className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl mb-6 overflow-hidden relative">
            <Text className="text-white font-bold text-lg mb-2">Acesso ao Drive</Text>
            <Text className="text-slate-400 text-xs mb-5 leading-5">
              O Google não permite login dentro do app. Abra o Drive no navegador seguro do seu celular,
              copie o link do vídeo e cole abaixo.
            </Text>

            <TouchableOpacity
              onPress={handleOpenDriveBrowser}
              disabled={isOpeningBrowser}
              className="bg-emerald-500 active:bg-emerald-600 disabled:opacity-60 rounded-xl py-4 items-center flex-row justify-center mb-6"
              activeOpacity={0.8}
            >
              {isOpeningBrowser ? (
                <ActivityIndicator size="small" color="#020617" />
              ) : (
                <>
                  <ExternalLink size={18} color="#020617" />
                  <Text className="text-slate-950 font-bold text-base ml-2">Abrir Google Drive no Navegador</Text>
                </>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center mb-6">
              <View className="flex-1 h-[1px] bg-slate-800" />
              <Text className="text-slate-500 text-[10px] px-3 font-extrabold uppercase tracking-wider">cole o link aqui</Text>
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

          <View className="bg-slate-900/40 border border-slate-900 rounded-2xl p-4">
            <View className="flex-row items-center mb-3">
              <HelpCircle size={16} color="#64748b" />
              <Text className="text-slate-300 font-bold text-xs uppercase tracking-wider ml-2">Como obter o link:</Text>
            </View>
            <Text className="text-slate-400 text-xs leading-5">
              1. Abra o Drive no navegador e faça login normalmente.{'\n'}
              2. Toque com o dedo no vídeo → Compartilhar → Copiar link.{'\n'}
              3. Volte ao NetTick e cole o link acima.{'\n'}
              4. O arquivo precisa estar como "Qualquer pessoa com o link" (Leitor) para todos na sala assistirem.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
