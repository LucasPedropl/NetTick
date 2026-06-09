import AsyncStorage from '@react-native-async-storage/async-storage';

const ACTIVE_ROOM_KEY = '@nettick:active_room_id';

/**
 * Persiste o ID da sala ativa para sobreviver a remontagens da navegação.
 */
export const activeRoomStorage = {
  get: async (): Promise<string | null> => {
    try {
      return await AsyncStorage.getItem(ACTIVE_ROOM_KEY);
    } catch (err) {
      console.error('[activeRoomStorage] Erro ao ler sala ativa:', err);
      return null;
    }
  },

  set: async (roomId: string | null): Promise<void> => {
    try {
      if (roomId) {
        await AsyncStorage.setItem(ACTIVE_ROOM_KEY, roomId);
      } else {
        await AsyncStorage.removeItem(ACTIVE_ROOM_KEY);
      }
    } catch (err) {
      console.error('[activeRoomStorage] Erro ao salvar sala ativa:', err);
    }
  },
};
