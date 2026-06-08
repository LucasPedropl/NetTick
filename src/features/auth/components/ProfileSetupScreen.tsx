import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { profileService } from '../services/profileService';
import { supabase } from '../../../lib/supabaseClient';
import { ArrowLeft, User, Check } from 'lucide-react-native';
import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from '../../room/components/RoomScreen';

type ProfileSetupScreenProps = StackScreenProps<RootStackParamList, 'ProfileSetup'>;

const PRESET_AVATARS = [
  { id: 'cat', name: 'Gatinho', url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=150&auto=format&fit=crop&q=80' },
  { id: 'fox', name: 'Raposa', url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=150&auto=format&fit=crop&q=80' },
  { id: 'panda', name: 'Panda', url: 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?w=150&auto=format&fit=crop&q=80' },
  { id: 'dog', name: 'Cachorrinho', url: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=150&auto=format&fit=crop&q=80' },
  { id: 'koala', name: 'Coala', url: 'https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=150&auto=format&fit=crop&q=80' },
  { id: 'rabbit', name: 'Coelhinho', url: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=150&auto=format&fit=crop&q=80' },
  { id: 'lion', name: 'Leão', url: 'https://images.unsplash.com/photo-1552410260-0fd9b577afa6?w=150&auto=format&fit=crop&q=80' },
  { id: 'penguin', name: 'Pinguim', url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=150&auto=format&fit=crop&q=80' },
];

export const ProfileSetupScreen = ({ route, navigation }: ProfileSetupScreenProps) => {
  const isEditing = route.params?.isEditing ?? false;
  
  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(PRESET_AVATARS[0].url);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigation.replace('Login');
          return;
        }

        setUserId(user.id);
        const profile = await profileService.getProfile(user.id);
        if (profile) {
          setUsername(profile.username);
          if (profile.avatar_url) {
            setSelectedAvatar(profile.avatar_url);
          }
        }
      } catch (err) {
        console.error('[ProfileSetupScreen] Erro ao carregar perfil:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [navigation]);

  const handleSave = async () => {
    if (!username.trim()) {
      setErrorMessage('Por favor, escolha um nome de exibição.');
      return;
    }

    if (username.trim().length < 3) {
      setErrorMessage('O nome deve ter pelo menos 3 caracteres.');
      return;
    }

    if (!userId) return;

    setErrorMessage(null);
    setIsSaving(true);

    try {
      const success = await profileService.updateProfile(userId, username, selectedAvatar);
      if (success) {
        if (isEditing) {
          navigation.goBack();
        } else {
          navigation.replace('MainTabs');
        }
      } else {
        setErrorMessage('Não foi possível salvar o perfil. Tente novamente.');
      }
    } catch (err) {
      console.error('[ProfileSetupScreen] Erro ao salvar:', err);
      setErrorMessage('Ocorreu um erro ao salvar o perfil.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator size="large" color="#f43f5e" />
        <Text className="text-slate-400 text-xs mt-3">Carregando Perfil...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {/* Cabeçalho */}
        <View className="flex-row items-center px-6 py-4 border-b border-slate-900 bg-slate-950">
          {isEditing && (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              className="p-1 rounded-full bg-slate-900 border border-slate-800 mr-4"
              activeOpacity={0.7}
            >
              <ArrowLeft size={20} color="#ffffff" />
            </TouchableOpacity>
          )}
          <Text className="text-white font-bold text-lg">
            {isEditing ? 'Editar Perfil' : 'Configurar Perfil'}
          </Text>
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="flex-1 px-6 py-6">
          <View className="items-center mb-8">
            <View className="relative">
              <Image
                source={{ uri: selectedAvatar }}
                className="w-24 h-24 rounded-full border-2 border-rose-500 bg-slate-900"
              />
              <View className="absolute bottom-0 right-0 bg-rose-600 rounded-full p-2 border-2 border-slate-950">
                <User size={14} color="#ffffff" />
              </View>
            </View>
            <Text className="text-slate-400 text-xs mt-3">Sua foto de perfil na sala de exibição</Text>
          </View>

          {errorMessage && (
            <View className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-5">
              <Text className="text-rose-400 text-xs font-semibold text-center">
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Nome de Exibição */}
          <View className="mb-6">
            <Text className="text-slate-400 text-xs font-semibold mb-2 ml-1">Como quer ser chamado?</Text>
            <TextInput
              className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm focus:border-rose-600"
              placeholder="Digite seu apelido"
              placeholderTextColor="#64748b"
              maxLength={20}
              value={username}
              onChangeText={(text) => {
                setUsername(text);
                setErrorMessage(null);
              }}
              editable={!isSaving}
            />
          </View>

          {/* Seletor de Avatar */}
          <View className="mb-8">
            <Text className="text-slate-400 text-xs font-semibold mb-3 ml-1">Escolha seu Avatar</Text>
            <View className="flex-row flex-wrap justify-between">
              {PRESET_AVATARS.map((avatar) => {
                const isSelected = selectedAvatar === avatar.url;
                return (
                  <TouchableOpacity
                    key={avatar.id}
                    onPress={() => setSelectedAvatar(avatar.url)}
                    className="w-[22%] aspect-square rounded-2xl mb-4 relative overflow-hidden bg-slate-900 border border-slate-800"
                    activeOpacity={0.7}
                  >
                    <Image source={{ uri: avatar.url }} className="w-full h-full" />
                    {isSelected && (
                      <View className="absolute inset-0 bg-rose-600/40 items-center justify-center">
                        <View className="bg-rose-600 rounded-full p-1 border border-white">
                          <Check size={12} color="#ffffff" />
                        </View>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Botão de Salvar */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={isSaving}
            className="bg-rose-600 active:bg-rose-700 disabled:bg-rose-900 rounded-xl py-3.5 flex-row justify-center items-center mt-auto"
            activeOpacity={0.8}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text className="text-white font-bold text-base">
                {isEditing ? 'Salvar Alterações' : 'Concluir Perfil'}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
