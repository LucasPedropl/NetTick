import { supabase } from '../../../lib/supabaseClient';

export interface AuthResponse {
  success: boolean;
  error?: string;
}

/**
 * Serviço de Autenticação integrado ao Supabase Auth.
 */
export const authService = {
  /**
   * Realiza login no Supabase Auth usando email e senha.
   */
  login: async (email: string, password: string): Promise<AuthResponse> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Erro desconhecido ao fazer login';
      return { success: false, error: errMsg };
    }
  },

  /**
   * Cadastra um novo usuário no Supabase Auth.
   */
  signUp: async (email: string, password: string): Promise<AuthResponse> => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Erro desconhecido ao cadastrar';
      return { success: false, error: errMsg };
    }
  },

  /**
   * Finaliza a sessão do usuário ativo.
   */
  logout: async (): Promise<void> => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Erro ao encerrar sessão:', err);
    }
  },
};
