import React, { useState } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { authService } from '../services/authService';

import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from '../../room/components/RoomScreen';

type LoginScreenProps = StackScreenProps<RootStackParamList, 'Login'>;


export const LoginScreen = ({ navigation }: LoginScreenProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email || !password) {
      setErrorMessage('Por favor, preencha todos os campos.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      if (isLoginMode) {
        const response = await authService.login(email, password);
        if (response.success) {
          // O fluxo de sessão do App.tsx redirecionará automaticamente
        } else {
          setErrorMessage(response.error || 'Credenciais inválidas.');
        }
      } else {
        const response = await authService.signUp(email, password);
        if (response.success) {
          setSuccessMessage('Conta criada! Verifique o e-mail se necessário ou faça login.');
          setIsLoginMode(true);
          setPassword('');
        } else {
          setErrorMessage(response.error || 'Erro ao criar conta.');
        }
      }
    } catch (error) {
      setErrorMessage('Ocorreu um erro inesperado.');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-slate-950"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="flex-1">
        <View className="flex-1 justify-center px-6 py-12">
          {/* Cabeçalho do App */}
          <View className="items-center mb-10">
            <Text className="text-4xl font-extrabold text-white tracking-widest">
              Net<Text className="text-rose-600">Tick</Text>
            </Text>
            <Text className="text-slate-400 mt-2 text-center text-sm font-medium">
              Assista mídias sincronizadas com seu amor em tempo real
            </Text>
          </View>

          {/* Card de Formulário */}
          <View className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl">
            <Text className="text-xl font-bold text-white mb-6 text-center">
              {isLoginMode ? 'Entrar na Conta' : 'Criar Conta do Casal'}
            </Text>

            {/* Alerta de Erro */}
            {errorMessage && (
              <View className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mb-5">
                <Text className="text-rose-400 text-xs font-semibold text-center">
                  {errorMessage}
                </Text>
              </View>
            )}

            {/* Alerta de Sucesso */}
            {successMessage && (
              <View className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 mb-5">
                <Text className="text-emerald-400 text-xs font-semibold text-center">
                  {successMessage}
                </Text>
              </View>
            )}

            {/* Campo E-mail */}
            <View className="mb-4">
              <Text className="text-slate-400 text-xs font-semibold mb-2 ml-1">E-mail</Text>
              <TextInput
                className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm focus:border-rose-600"
                placeholder="seuemail@exemplo.com"
                placeholderTextColor="#64748b"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setErrorMessage(null);
                }}
                editable={!isLoading}
              />
            </View>

            {/* Campo Senha */}
            <View className="mb-6">
              <Text className="text-slate-400 text-xs font-semibold mb-2 ml-1">Senha</Text>
              <TextInput
                className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm focus:border-rose-600"
                placeholder="Sua senha secreta"
                placeholderTextColor="#64748b"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setErrorMessage(null);
                }}
                editable={!isLoading}
              />
            </View>

            {/* Botão de Envio */}
            <TouchableOpacity
              className="bg-rose-600 active:bg-rose-700 disabled:bg-rose-900 rounded-xl py-3.5 flex-row justify-center items-center"
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text className="text-white font-bold text-base">
                  {isLoginMode ? 'Entrar' : 'Cadastrar'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Alternador de Modo */}
            <TouchableOpacity
              className="mt-6 py-2"
              onPress={() => {
                setIsLoginMode(!isLoginMode);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              disabled={isLoading}
            >
              <Text className="text-slate-400 text-xs text-center">
                {isLoginMode ? 'Não tem uma conta? ' : 'Já possui uma conta? '}
                <Text className="text-rose-500 font-bold">
                  {isLoginMode ? 'Cadastre-se' : 'Faça Login'}
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
