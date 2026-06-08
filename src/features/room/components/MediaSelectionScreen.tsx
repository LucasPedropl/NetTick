import React, { useEffect, useState } from 'react';
import { Text, View, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Image } from 'react-native';
import { authService } from '../../auth/services/authService';
import { profileService, UserProfile } from '../../auth/services/profileService';
import { roomService } from '../services/roomService';
import { supabase } from '../../../lib/supabaseClient';
import { LogOut, Plus, LogIn, Edit2, Play, Compass, ArrowRight } from 'lucide-react-native';

interface MediaSelectionScreenProps {
  navigation: any;
  activeRoomId: string | null;
  setActiveRoomId: (id: string | null) => void;
  onNavigateToRoom: () => void;
}

export const MediaSelectionScreen = ({
  navigation,
  activeRoomId,
  setActiveRoomId,
  onNavigateToRoom,
}: MediaSelectionScreenProps) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const checkProfileAndSetup = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigation.replace('Login');
          return;
        }

        const userProfile = await profileService.getProfile(user.id);
        if (userProfile === null) {
          navigation.replace('ProfileSetup');
          return;
        } else if (userProfile === undefined) {
          setErrorMessage('Erro de conexão ao carregar perfil. Usando perfil local temporário.');
          setProfile({
            id: user.id,
            username: user.email?.split('@')[0] || 'Usuário',
            avatar_url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=150&auto=format&fit=crop&q=80'
          });
        } else {
          setProfile(userProfile);
        }
      } catch (err) {
        console.error('[MediaSelectionScreen] Erro ao carregar perfil:', err);
      } finally {
        setIsLoadingProfile(false);
      }
    };

    checkProfileAndSetup();
  }, [navigation]);

  const handleLogout = async () => {
    await authService.logout();
    navigation.replace('Login');
  };

  const handleCreateRoom = async () => {
    if (!profile) return;
    setErrorMessage(null);
    setIsActionLoading(true);

    try {
      const newRoomId = await roomService.createRoom(profile.id);
      if (newRoomId) {
        setActiveRoomId(newRoomId);
        // Pequeno timeout para dar tempo de atualizar o estado antes do scroll
        setTimeout(onNavigateToRoom, 100);
      } else {
        setErrorMessage('Erro ao criar sala. Tente novamente.');
      }
    } catch (err) {
      console.error('[MediaSelectionScreen] Falha ao criar sala:', err);
      setErrorMessage('Erro inesperado ao criar sala.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    const cleanId = inviteCode.trim();
    if (!cleanId) {
      setErrorMessage('Por favor, insira o código da sala.');
      return;
    }

    setErrorMessage(null);
    setIsActionLoading(true);

    try {
      const room = await roomService.getRoom(cleanId);
      if (room) {
        setActiveRoomId(cleanId);
        setTimeout(onNavigateToRoom, 100);
      } else {
        setErrorMessage('Sala não encontrada. Verifique o código de convite.');
      }
    } catch (err) {
      console.error('[MediaSelectionScreen] Erro ao entrar na sala:', err);
      setErrorMessage('Código de sala inválido ou inexistente.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleLeaveActiveRoom = () => {
    setActiveRoomId(null);
    setInviteCode('');
    setErrorMessage(null);
  };

  if (isLoadingProfile) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator size="large" color="#f43f5e" />
        <Text className="text-slate-400 text-xs mt-3">Carregando Lobby...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-950">
      {/* Top Bar com Informações do Perfil */}
      <View className="flex-row justify-between items-center px-6 py-4 border-b border-slate-900 bg-slate-950">
        <TouchableOpacity
          onPress={() => navigation.navigate('ProfileSetup', { isEditing: true })}
          className="flex-row items-center bg-slate-900/50 border border-slate-800/80 rounded-full pl-2 pr-4 py-1.5"
          activeOpacity={0.7}
        >
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} className="w-8 h-8 rounded-full bg-slate-950" />
          ) : (
            <View className="w-8 h-8 rounded-full bg-slate-800 items-center justify-center" />
          )}
          <View className="ml-2">
            <Text className="text-white text-xs font-bold">{profile?.username}</Text>
            <Text className="text-[9px] text-slate-500 font-semibold">Editar Perfil</Text>
          </View>
          <Edit2 size={10} color="#f43f5e" className="ml-2" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleLogout}
          className="flex-row items-center bg-slate-900/85 border border-slate-850 rounded-full px-4 py-2"
          activeOpacity={0.7}
        >
          <LogOut size={14} color="#ef4444" />
          <Text className="text-rose-500 text-xs font-bold ml-2">Sair</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-6 pt-6" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Banner do App */}
        <View className="items-center mb-8">
          <Text className="text-3xl font-black text-white">
            Net<Text className="text-rose-600">Tick</Text>
          </Text>
          <Text className="text-slate-500 text-xs mt-1 font-bold">Cinema Sincronizado</Text>
        </View>

        {errorMessage && (
          <View className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 mb-6">
            <Text className="text-rose-400 text-xs font-semibold text-center">{errorMessage}</Text>
          </View>
        )}

        {/* FLUXO A: Usuário já possui uma sala ativa */}
        {activeRoomId ? (
          <View className="bg-slate-900 border border-slate-800 rounded-3xl p-6 relative overflow-hidden">
            <View className="flex-row items-center mb-4">
              <View className="bg-rose-600/10 p-2.5 rounded-2xl mr-3">
                <Play size={20} color="#f43f5e" />
              </View>
              <View className="flex-1">
                <Text className="text-white text-lg font-bold">Você está em uma sala!</Text>
                <Text className="text-slate-400 text-xs" numberOfLines={1}>
                  Sala ID: {activeRoomId.substring(0, 16)}...
                </Text>
              </View>
            </View>

            <Text className="text-slate-500 text-xs leading-5 mb-6">
              Deslize a tela para a **direita** para voltar ao player e conversar com seus convidados.
            </Text>

            <View className="space-y-3">
              <TouchableOpacity
                onPress={onNavigateToRoom}
                className="bg-rose-600 active:bg-rose-700 rounded-2xl py-4 flex-row items-center justify-center"
                activeOpacity={0.8}
              >
                <Text className="text-white font-bold text-sm">Entrar na Sala</Text>
                <ArrowRight size={14} color="#ffffff" className="ml-2" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleLeaveActiveRoom}
                className="bg-slate-950 active:bg-slate-900 border border-slate-800 rounded-2xl py-3.5 items-center justify-center"
                activeOpacity={0.8}
              >
                <Text className="text-rose-500 font-bold text-xs">Sair desta Sala</Text>
              </TouchableOpacity>
            </View>

            <View className="absolute right-0 bottom-0 opacity-5">
              <Compass size={160} color="#ffffff" />
            </View>
          </View>
        ) : (
          /* FLUXO B: Nenhuma sala ativa */
          <View className="space-y-6">
            {/* Card: Criar Sala */}
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
              <View className="flex-row items-center mb-3">
                <View className="bg-rose-600/10 p-2.5 rounded-2xl mr-3">
                  <Plus size={20} color="#f43f5e" />
                </View>
                <View>
                  <Text className="text-white text-lg font-bold">Criar Nova Sala</Text>
                  <Text className="text-slate-400 text-xs font-semibold">Crie uma sala e convide quem quiser</Text>
                </View>
              </View>

              <Text className="text-slate-500 text-[10px] leading-4 my-2">
                Dica: Você também pode deslizar o dedo para a **direita** para criar uma sala na hora!
              </Text>
              
              <TouchableOpacity
                onPress={handleCreateRoom}
                disabled={isActionLoading}
                className="bg-rose-600 active:bg-rose-700 disabled:bg-rose-900 rounded-2xl py-4 items-center justify-center mt-3"
                activeOpacity={0.8}
              >
                {isActionLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="text-white font-bold text-sm">Criar Sala Compartilhada</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Card: Entrar em Sala */}
            <View className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
              <View className="flex-row items-center mb-4">
                <View className="bg-sky-500/10 p-2.5 rounded-2xl mr-3">
                  <LogIn size={20} color="#0ea5e9" />
                </View>
                <View>
                  <Text className="text-white text-lg font-bold">Entrar em uma Sala</Text>
                  <Text className="text-slate-400 text-xs">Participe da sessão usando o código</Text>
                </View>
              </View>

              <View className="mb-4">
                <TextInput
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-white text-sm focus:border-sky-500"
                  placeholder="Cole o ID de convite da sala"
                  placeholderTextColor="#475569"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={inviteCode}
                  onChangeText={(text) => {
                    setInviteCode(text);
                    setErrorMessage(null);
                  }}
                  editable={!isActionLoading}
                />
              </View>

              <TouchableOpacity
                onPress={handleJoinRoom}
                disabled={isActionLoading}
                className="bg-sky-600 active:bg-sky-700 disabled:bg-sky-900 rounded-2xl py-4 items-center justify-center"
                activeOpacity={0.8}
              >
                {isActionLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="text-white font-bold text-sm">Entrar na Sala</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};
