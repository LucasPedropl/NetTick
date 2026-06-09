import React, { useRef, useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Dimensions, ActivityIndicator, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../../lib/supabaseClient';
import { roomService } from '../services/roomService';
import { activeRoomStorage } from '../services/activeRoomStorage';
import { MediaSelectionScreen } from './MediaSelectionScreen';
import { RoomScreen } from './RoomScreen';
import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from './RoomScreen';

type MainTabsScreenProps = StackScreenProps<RootStackParamList, 'MainTabs'>;

export const MainTabsScreen = ({ navigation, route }: MainTabsScreenProps) => {
  const [activeRoomId, setActiveRoomIdState] = useState<string | null>(null);
  const [isHydratingRoom, setIsHydratingRoom] = useState(true);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const windowWidth = Dimensions.get('window').width;

  const setActiveRoomId = useCallback((roomId: string | null) => {
    setActiveRoomIdState(roomId);
    activeRoomStorage.set(roomId);
  }, []);

  useEffect(() => {
    const hydrateActiveRoom = async () => {
      try {
        const storedRoomId = await activeRoomStorage.get();
        if (storedRoomId) {
          setActiveRoomIdState(storedRoomId);
        }
      } catch (err) {
        console.error('[MainTabsScreen] Erro ao restaurar sala ativa:', err);
      } finally {
        setIsHydratingRoom(false);
      }
    };

    hydrateActiveRoom();
  }, []);

  const goToRoomTab = useCallback(() => {
    scrollRef.current?.scrollTo({ x: windowWidth, animated: true });
  }, [windowWidth]);

  const goToLobbyTab = useCallback(() => {
    scrollRef.current?.scrollTo({ x: 0, animated: true });
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (route.params?.scrollToRoom) {
        setTimeout(goToRoomTab, 150);
        navigation.setParams({ scrollToRoom: undefined });
      }
    }, [route.params?.scrollToRoom, goToRoomTab, navigation])
  );

  const handleScrollEnd = async (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const xOffset = event.nativeEvent.contentOffset.x;
    const currentPage = Math.round(xOffset / windowWidth);

    if (currentPage === 1 && !activeRoomId) {
      setIsCreatingRoom(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const newRoomId = await roomService.createRoom(user.id);
          if (newRoomId) {
            setActiveRoomId(newRoomId);
          } else {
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

  if (isHydratingRoom) {
    return (
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center" edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color="#f43f5e" />
        <Text className="text-slate-400 text-xs mt-3">Restaurando sua sala...</Text>
      </SafeAreaView>
    );
  }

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
        <View style={{ width: windowWidth }} className="flex-1">
          <MediaSelectionScreen
            navigation={navigation}
            activeRoomId={activeRoomId}
            setActiveRoomId={setActiveRoomId}
            onNavigateToRoom={goToRoomTab}
          />
        </View>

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
