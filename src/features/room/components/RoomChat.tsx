import React, { useState, useRef, useEffect } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Image,
  Dimensions,
} from 'react-native';
import { ChatMessage } from '../hooks/useRoomSync';
import { Send, User, Camera, Image as ImageIcon } from 'lucide-react-native';
import { supabase } from '../../../lib/supabaseClient';
import * as ImagePicker from 'expo-image-picker';

interface RoomChatProps {
  messages: ChatMessage[];
  onSendMessage: (text: string, image?: string) => void;
}

export const RoomChat = ({ messages, onSendMessage }: RoomChatProps) => {
  const [inputText, setInputText] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    };
    fetchUser();
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText('');
  };

  const handlePickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        console.warn('[RoomChat] Permissão de galeria negada.');
        return;
      }

      setIsUploading(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.15, // Alta compactação para payload rápido
        aspect: [1, 1],
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0].base64) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        onSendMessage('', base64Image);
      }
    } catch (err) {
      console.error('[RoomChat] Erro ao selecionar imagem:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const renderItem = ({ item }: { item: ChatMessage }) => {
    const isMe = item.sender_id === currentUserId;

    return (
      <View className={`flex-row mb-3 items-end ${isMe ? 'justify-end' : 'justify-start'}`}>
        {/* Avatar do parceiro */}
        {!isMe && (
          <View className="mr-2 mb-0.5">
            {item.avatar_url ? (
              <Image source={{ uri: item.avatar_url }} className="w-7 h-7 rounded-full bg-slate-900 border border-slate-800" />
            ) : (
              <View className="w-7 h-7 rounded-full bg-slate-800 items-center justify-center">
                <User size={12} color="#94a3b8" />
              </View>
            )}
          </View>
        )}

        {/* Balão da Mensagem */}
        <View
          className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${
            isMe
              ? 'bg-rose-600 rounded-tr-none'
              : 'bg-slate-900 border border-slate-800 rounded-tl-none'
          }`}
        >
          {!isMe && (
            <Text className="text-rose-400 text-[10px] font-bold mb-1">{item.sender}</Text>
          )}

          {/* Renderiza imagem se houver */}
          {item.image && (
            <Image
              source={{ uri: item.image }}
              className="w-40 h-40 rounded-xl mb-1.5 bg-slate-950"
              resizeMode="cover"
            />
          )}

          {/* Renderiza texto se houver */}
          {item.text.trim() !== '' && (
            <Text className="text-white text-sm leading-5">{item.text}</Text>
          )}

          <View className="flex-row items-center justify-end mt-1 opacity-70">
            <Text className="text-slate-300 text-[8px] mr-1.5">
              {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>

            {/* Confirmação de recebimento/leitura */}
            {isMe && (
              <View className="flex-row items-center">
                {item.status === 'sending' ? (
                  <Text className="text-slate-400 text-[8px]">...</Text>
                ) : item.read ? (
                  // Double check azul/celeste de lido
                  <Text className="text-sky-400 text-[10px] font-black">✓✓</Text>
                ) : (
                  // Single check cinza de enviado
                  <Text className="text-slate-400 text-[10px] font-bold">✓</Text>
                )}
              </View>
            )}
          </View>
        </View>

        {/* Nosso Avatar */}
        {isMe && (
          <View className="ml-2 mb-0.5">
            {item.avatar_url ? (
              <Image source={{ uri: item.avatar_url }} className="w-7 h-7 rounded-full bg-slate-900 border border-rose-500/55" />
            ) : (
              <View className="w-7 h-7 rounded-full bg-rose-950 items-center justify-center border border-rose-600/50">
                <User size={12} color="#f43f5e" />
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  // Altura do player de vídeo (38% da tela) para compensar o teclado no iOS
  const windowHeight = Dimensions.get('window').height;
  const playerHeight = windowHeight * 0.38;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? playerHeight + 70 : 0}
      className="flex-1 bg-slate-950"
    >
      <View className="flex-1 bg-slate-950 px-4 pt-2 border-t border-slate-900">
        {/* Lista de Mensagens */}
        {messages.length === 0 ? (
          <View className="flex-1 items-center justify-center py-10">
            <Text className="text-slate-600 text-xs text-center leading-5">
              Nenhuma mensagem por aqui.{'\n'}Envie texto ou fotos para começar!
            </Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingVertical: 12 }}
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Barra de Digitação */}
        <View className="flex-row items-center py-3 border-t border-slate-900">
          <TouchableOpacity
            onPress={handlePickImage}
            disabled={isUploading}
            className="bg-slate-900 border border-slate-800 rounded-full p-2.5 items-center justify-center mr-2 active:bg-slate-850"
            activeOpacity={0.8}
          >
            <Camera size={16} color="#64748b" />
          </TouchableOpacity>

          <TextInput
            className="flex-1 bg-slate-900 border border-slate-800 rounded-full px-4 py-2.5 text-white text-sm mr-2 focus:border-rose-600"
            placeholder="Conversar..."
            placeholderTextColor="#64748b"
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSend}
            autoCorrect={false}
          />
          <TouchableOpacity
            onPress={handleSend}
            className="bg-rose-600 rounded-full p-2.5 items-center justify-center"
            activeOpacity={0.8}
          >
            <Send size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};
