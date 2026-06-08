import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { RealtimeChannel } from '@supabase/supabase-js';
import { profileService } from '../../auth/services/profileService';
import { QueueItem } from '../services/roomService';

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender: string;
  avatar_url: string;
  text: string;
  image?: string; // URL ou string Base64 da imagem compactada
  timestamp: number;
  status?: 'sending' | 'sent';
  read?: boolean;
}

export interface RoomMember {
  id: string;
  username: string;
  avatar_url: string;
}

/**
 * Hook customizado para gerenciar a sincronização do chat, membros online, fila e status de mensagens.
 */
export const useRoomSync = (roomId: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string>('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  
  const channelRef = useRef<RealtimeChannel | null>(null);
  const presenceChannelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!roomId) return;
    let active = true;

    // 1. Busca os dados iniciais do banco
    const fetchInitialData = async () => {
      try {
        const { data, error } = await supabase
          .from('rooms')
          .select('current_video_url, queue')
          .eq('id', roomId)
          .maybeSingle();

        if (!error && data && active) {
          setCurrentVideoUrl(data.current_video_url || '');
          setQueue(data.queue || []);
        }
      } catch (err) {
        console.error('[useRoomSync] Erro ao buscar dados iniciais:', err);
      } finally {
        if (active) setIsSyncing(false);
      }
    };

    fetchInitialData();

    // 2. Configura o canal de chat (Broadcast) e Confirmações
    const activeChannels = supabase.getChannels();
    const chatChannelName = `room_${roomId}`;
    const duplicateChat = activeChannels.find((c) => c.topic === `realtime:${chatChannelName}`);
    if (duplicateChat) {
      supabase.removeChannel(duplicateChat);
    }

    const chatChannel = supabase.channel(chatChannelName);
    chatChannel
      .on('broadcast', { event: 'chat_message' }, (payload) => {
        if (!active) return;
        const newMessage = payload.payload as ChatMessage;
        
        // Adiciona a mensagem recebida do parceiro
        setMessages((prev) => [...prev, newMessage]);

        // Retorna a confirmação de visualização instantânea
        const sendReadReceipt = async () => {
          const { data: { user } } = await supabase.auth.getUser();
          if (user && newMessage.sender_id !== user.id) {
            chatChannel.send({
              type: 'broadcast',
              event: 'chat_message_read',
              payload: { messageId: newMessage.id, readerId: user.id }
            });
          }
        };
        sendReadReceipt();
      })
      .on('broadcast', { event: 'chat_message_read' }, (payload) => {
        if (!active) return;
        const { messageId } = payload.payload;
        
        // Atualiza a mensagem local marcando-a como lida (double check)
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageId ? { ...msg, read: true } : msg
          )
        );
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log(`[useRoomSync] Inscrito no canal de chat com recibos: ${chatChannelName}`);
        }
      });

    channelRef.current = chatChannel;

    // 3. Configura a Presença em tempo real (Supabase Presence)
    const presenceChannelName = `presence_${roomId}`;
    const duplicatePres = activeChannels.find((c) => c.topic === `realtime:${presenceChannelName}`);
    if (duplicatePres) {
      supabase.removeChannel(duplicatePres);
    }

    const presenceChannel = supabase.channel(presenceChannelName);
    
    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        if (!active) return;
        const state = presenceChannel.presenceState();
        
        const usersList: RoomMember[] = Object.values(state)
          .flat()
          .map((item: any) => ({
            id: item.user_id,
            username: item.username || 'Usuário',
            avatar_url: item.avatar_url || '',
          }));
        
        const uniqueMembers = usersList.filter(
          (member, index, self) => self.findIndex((m) => m.id === member.id) === index
        );
        
        setMembers(uniqueMembers);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && active) {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const profile = await profileService.getProfile(user.id);
            presenceChannel.track({
              user_id: user.id,
              username: profile?.username || user.email?.split('@')[0] || 'Convidado',
              avatar_url: profile?.avatar_url || '',
            });
          }
        }
      });

    presenceChannelRef.current = presenceChannel;

    // 4. Configura Postgres Changes para escutar atualizações da sala
    const dbChannelName = `db_room_${roomId}`;
    const duplicateDb = activeChannels.find((c) => c.topic === `realtime:${dbChannelName}`);
    if (duplicateDb) {
      supabase.removeChannel(duplicateDb);
    }

    const dbChannel = supabase.channel(dbChannelName);
    dbChannel
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          if (!active) return;
          const newVideoUrl = payload.new.current_video_url;
          const newQueue = payload.new.queue;
          setCurrentVideoUrl(newVideoUrl || '');
          if (newQueue) {
            setQueue(newQueue);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log(`[useRoomSync] DB Room sync configurado.`);
        }
      });

    return () => {
      active = false;
      if (channelRef.current) supabase.removeChannel(channelRef.current);
      if (presenceChannelRef.current) supabase.removeChannel(presenceChannelRef.current);
      supabase.removeChannel(dbChannel);
    };
  }, [roomId]);

  /**
   * Envia uma mensagem de chat ou imagem via broadcast.
   */
  const sendMessage = async (text: string, image?: string) => {
    if (!channelRef.current || (!text.trim() && !image)) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const profile = await profileService.getProfile(user.id);
      const messageId = Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
      
      const newMessage: ChatMessage = {
        id: messageId,
        sender_id: user.id,
        sender: profile?.username || user.email?.split('@')[0] || 'Usuário',
        avatar_url: profile?.avatar_url || '',
        text: text.trim(),
        image,
        timestamp: Date.now(),
        status: 'sending',
        read: false,
      };

      // Adiciona mensagem localmente com status de envio pendente
      setMessages((prev) => [...prev, newMessage]);

      // Transmite a mensagem
      channelRef.current
        .send({
          type: 'broadcast',
          event: 'chat_message',
          payload: { ...newMessage, status: 'sent' }, // Envia com 'sent' para o receptor
        })
        .then(() => {
          // Atualiza o status local para enviado (check simples)
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === messageId ? { ...msg, status: 'sent' } : msg
            )
          );
        })
        .catch((err) => {
          console.error('[useRoomSync] Erro ao transmitir mensagem:', err);
          // Fallback para não travar a UI
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === messageId ? { ...msg, status: 'sent' } : msg
            )
          );
        });
    } catch (err) {
      console.error('[useRoomSync] Erro no fluxo de envio:', err);
    }
  };

  return {
    messages,
    sendMessage,
    currentVideoUrl,
    queue,
    members,
    isSyncing,
  };
};
