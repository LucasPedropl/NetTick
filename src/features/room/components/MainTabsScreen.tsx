import React, { useRef, useState, useEffect } from 'react';
import { View, ScrollView, Dimensions, ActivityIndicator, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../../lib/supabaseClient';
import { roomService } from '../services/roomService';
import { MediaSelectionScreen } from './MediaSelectionScreen';
import { RoomScreen } from './RoomScreen';
import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from './RoomScreen';

type MainTabsScreenProps = StackScreenProps<RootStackParamList, 'MainTabs'>;

export const MainTabsScreen = ({ navigation }: MainTabsScreenProps) => {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const windowWidth = Dimensions.get('window').width;

  // Rola programaticamente para a aba de reprodução (Sala)
  const goToRoomTab = () => {
    scrollRef.current?.scrollTo({ x: windowWidth, animated: true });
  };

  // Rola programaticamente para a aba do lobby (Tela Principal)
  const goToLobbyTab = () => {
    scrollRef.current?.scrollTo({ x: 0, animated: true });
  };

  // Detecta quando a rolagem por swipe termina para gerenciar criação automática de sala
  const handleScrollEnd = async (event: any) => {
    const xOffset = event.nativeEvent.contentOffset.x;
    const currentPage = Math.round(xOffset / windowWidth);

    if (currentPage === 1 && !activeRoomId) {
      // Usuário deu swipe para a sala mas não tem sala ativa. Cria uma automaticamente!
      setIsCreatingRoom(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const newRoomId = await roomService.createRoom(user.id);
          if (newRoomId) {
            setActiveRoomId(newRoomId);
          } else {
            // Se falhar ao criar a sala, rola de volta para o Lobby
            scrollRef.current?.scrollTo({ x: 0, animated: true });
          }
        } else {
          scrollRef.current?.scrollTo({ x: 0, animated: true });
        }
      } catch (err) {
        console.error('[MainTabsScreen] Falha ao criar sala automática por swipe:', err);
        scrollRef.current?.scrollTo({ x: 0, animated: true });
      } finally {
        setIsCreatingRoom(false);
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-950" edges={['top', 'bottom']}>
      {isCreatingRoom && (
        <View className="absolute inset-0 bg-slate-950/90 z-50 items-center justify-center">
          <ActivityIndicator size="large" color="#f43f5e" />
          <Text className="text-white text-sm font-bold mt-3">Criando Sala de Cinema...</Text>
          <Text className="text-slate-500 text-xs mt-1">Conectando ao Supabase</Text>
        </View>
      )}

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        bounces={false}
        className="flex-1"
        style={{ width: windowWidth }}
        contentContainerStyle={{ width: windowWidth * 2 }}
      >
        {/* Aba 0: Lobby / Tela Principal (Esquerda) */}
        <View style={{ width: windowWidth }} className="flex-1">
          <MediaSelectionScreen
            navigation={navigation}
            activeRoomId={activeRoomId}
            setActiveRoomId={setActiveRoomId}
            onNavigateToRoom={goToRoomTab}
          />
        </View>

        {/* Aba 1: Sala Compartilhada / Reprodução (Direita) */}
        <View style={{ width: windowWidth }} className="flex-1">
          <RoomScreen
            navigation={navigation}
            activeRoomId={activeRoomId}
            setActiveRoomId={setActiveRoomId}
            onNavigateToLobby={goToLobbyTab}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
