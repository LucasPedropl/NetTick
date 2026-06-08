import { supabase } from '../../../lib/supabaseClient';

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string;
  updated_at?: string;
}

/**
 * Serviço responsável por gerenciar os perfis de usuários no Supabase.
 */
export const profileService = {
  /**
   * Obtém o perfil do usuário pelo ID.
   */
  getProfile: async (userId: string): Promise<UserProfile | null | undefined> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('[profileService] Erro ao buscar perfil:', error.message);
        return undefined;
      }

      return data as UserProfile | null;
    } catch (err) {
      console.error('[profileService] Falha ao consultar perfil no banco:', err);
      return undefined;
    }
  },

  /**
   * Salva ou atualiza o perfil de um usuário (upsert).
   */
  updateProfile: async (userId: string, username: string, avatarUrl: string): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          username: username.trim(),
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error('[profileService] Erro ao salvar perfil:', error.message);
        return false;
      }

      console.log('[profileService] Perfil do usuário atualizado com sucesso:', username);
      return true;
    } catch (err) {
      console.error('[profileService] Falha ao atualizar perfil no banco:', err);
      return false;
    }
  },
};
