import { supabase } from '../../../lib/supabaseClient';

export const DEFAULT_ROOM_ID = 'd40d9959-195f-4a37-9759-4bf91295fc72';

export interface QueueItem {
  id: string;
  url: string;
  title: string;
  source: string;
}

export interface RoomData {
  id: string;
  created_by: string | null;
  current_video_url: string | null;
  current_video_source: string | null;
  is_playing: boolean;
  current_time: number;
  queue: QueueItem[];
}

/**
 * Serviço responsável por gerenciar as salas e filas de reprodução no Supabase.
 */
export const roomService = {
  /**
   * Cria uma nova sala compartilhada com UUID aleatório.
   */
  createRoom: async (creatorId: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .insert({
          created_by: creatorId,
          current_video_url: '',
          current_video_source: 'drive',
          is_playing: false,
          current_time: 0,
          queue: []
        })
        .select('id')
        .single();

      if (error) {
        console.error('[roomService] Erro ao criar sala:', error.message);
        return null;
      }

      console.log('[roomService] Nova sala compartilhada criada:', data.id);
      return data.id;
    } catch (err) {
      console.error('[roomService] Falha ao criar sala no banco:', err);
      return null;
    }
  },

  /**
   * Busca os dados de uma sala específica.
   */
  getRoom: async (roomId: string): Promise<RoomData | null> => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();

      if (error) {
        console.error('[roomService] Erro ao buscar dados da sala:', error.message);
        return null;
      }

      return data as RoomData | null;
    } catch (err) {
      console.error('[roomService] Falha ao consultar sala:', err);
      return null;
    }
  },

  /**
   * Atualiza a URL do vídeo atual da sala no Supabase.
   */
  updateRoomVideo: async (roomId: string, videoUrl: string, source: string = 'drive'): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('rooms')
        .update({
          current_video_url: videoUrl,
          current_video_source: source,
          current_time: 0,
          is_playing: false,
        })
        .eq('id', roomId);

      if (error) {
        console.error('[roomService] Erro ao atualizar vídeo da sala:', error.message);
        return false;
      }

      console.log(`[roomService] Vídeo da sala ${roomId} atualizado para:`, videoUrl);
      return true;
    } catch (err) {
      console.error('[roomService] Falha ao atualizar vídeo no banco:', err);
      return false;
    }
  },

  /**
   * Adiciona um item de vídeo à fila de reprodução da sala.
   */
  addToQueue: async (roomId: string, url: string, title: string, source: string): Promise<boolean> => {
    try {
      const room = await roomService.getRoom(roomId);
      if (!room) return false;

      const currentQueue = Array.isArray(room.queue) ? room.queue : [];
      const newItem: QueueItem = {
        id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
        url,
        title,
        source,
      };

      const newQueue = [...currentQueue, newItem];

      // Se a sala não tiver vídeo tocando no momento (url vazia), coloca este vídeo como atual
      const shouldPlayImmediately = !room.current_video_url || room.current_video_url.trim() === '';
      const updateData: any = { queue: newQueue };
      
      if (shouldPlayImmediately) {
        updateData.current_video_url = url;
        updateData.current_video_source = source;
        updateData.current_time = 0;
        updateData.is_playing = false;
      }

      const { error } = await supabase
        .from('rooms')
        .update(updateData)
        .eq('id', roomId);

      if (error) {
        console.error('[roomService] Erro ao adicionar item à fila:', error.message);
        return false;
      }

      console.log('[roomService] Item adicionado à fila com sucesso:', title);
      return true;
    } catch (err) {
      console.error('[roomService] Falha ao adicionar à fila:', err);
      return false;
    }
  },

  /**
   * Remove um item específico da fila de reprodução.
   */
  removeFromQueue: async (roomId: string, itemId: string): Promise<boolean> => {
    try {
      const room = await roomService.getRoom(roomId);
      if (!room) return false;

      const currentQueue = Array.isArray(room.queue) ? room.queue : [];
      const newQueue = currentQueue.filter((item) => item.id !== itemId);

      const { error } = await supabase
        .from('rooms')
        .update({ queue: newQueue })
        .eq('id', roomId);

      if (error) {
        console.error('[roomService] Erro ao remover item da fila:', error.message);
        return false;
      }

      console.log('[roomService] Item removido da fila:', itemId);
      return true;
    } catch (err) {
      console.error('[roomService] Falha ao remover da fila:', err);
      return false;
    }
  },

  /**
   * Avança a reprodução para o próximo item da fila de reprodução.
   * Remove o item do topo da fila e define-o como vídeo atual.
   */
  nextInQueue: async (roomId: string): Promise<boolean> => {
    try {
      const room = await roomService.getRoom(roomId);
      if (!room) return false;

      const currentQueue = Array.isArray(room.queue) ? room.queue : [];
      if (currentQueue.length === 0) {
        // Se a fila estiver vazia, limpa o vídeo atual
        const { error } = await supabase
          .from('rooms')
          .update({
            current_video_url: '',
            current_video_source: 'drive',
            current_time: 0,
            is_playing: false,
          })
          .eq('id', roomId);
        
        return !error;
      }

      const [nextVideo, ...remainingQueue] = currentQueue;

      const { error } = await supabase
        .from('rooms')
        .update({
          current_video_url: nextVideo.url,
          current_video_source: nextVideo.source,
          current_time: 0,
          is_playing: false,
          queue: remainingQueue,
        })
        .eq('id', roomId);

      if (error) {
        console.error('[roomService] Erro ao avançar fila:', error.message);
        return false;
      }

      console.log('[roomService] Avançou para o próximo vídeo:', nextVideo.title);
      return true;
    } catch (err) {
      console.error('[roomService] Falha ao avançar fila:', err);
      return false;
    }
  },
};
