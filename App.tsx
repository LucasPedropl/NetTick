import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { ActivityIndicator, View, StatusBar } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { supabase } from './src/lib/supabaseClient';
import { LoginScreen } from './src/features/auth/components/LoginScreen';
import { ProfileSetupScreen } from './src/features/auth/components/ProfileSetupScreen';
import { MainTabsScreen } from './src/features/room/components/MainTabsScreen';
import { NetflixWebViewScreen } from './src/features/room/components/NetflixWebViewScreen';
import { PrimeVideoWebViewScreen } from './src/features/room/components/PrimeVideoWebViewScreen';
import { GoogleDriveInputScreen } from './src/features/room/components/GoogleDriveInputScreen';
import { RootStackParamList } from './src/features/room/components/RoomScreen';
import { profileService } from './src/features/auth/services/profileService';
import "./src/styles/global.css";

const Stack = createStackNavigator<RootStackParamList>();

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initialRoute, setInitialRoute] = useState<'MainTabs' | 'ProfileSetup'>('MainTabs');

  useEffect(() => {
    const checkUserSession = async (currentSession: Session | null) => {
      if (!currentSession) {
        setSession(null);
        setIsInitializing(false);
        return;
      }

      try {
        const profile = await profileService.getProfile(currentSession.user.id);
        setSession(currentSession);
        if (profile === null) {
          // Perfil realmente não existe no banco
          setInitialRoute('ProfileSetup');
        } else {
          // Perfil existe ou erro de conexão (neste caso, assume MainTabs para evitar travamentos)
          setInitialRoute('MainTabs');
        }
      } catch (err) {
        console.error('[App] Erro ao verificar perfil na inicialização:', err);
        setSession(currentSession);
        setInitialRoute('MainTabs');
      } finally {
        setIsInitializing(false);
      }
    };

    // Recupera a sessão ativa do armazenamento do dispositivo (AsyncStorage)
    supabase.auth.getSession().then(({ data: { session } }) => {
      checkUserSession(session);
    });

    // Escuta mudanças no estado de autenticação (Login, Logout, Expiração de token)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await checkUserSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (isInitializing) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-950">
        <ActivityIndicator size="large" color="#f43f5e" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor="#020617" />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!session ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            {initialRoute === 'ProfileSetup' ? (
              <>
                <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
                <Stack.Screen name="MainTabs" component={MainTabsScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="MainTabs" component={MainTabsScreen} />
                <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
              </>
            )}
            <Stack.Screen name="NetflixWebView" component={NetflixWebViewScreen} />
            <Stack.Screen name="PrimeVideoWebView" component={PrimeVideoWebViewScreen} />
            <Stack.Screen name="GoogleDriveInput" component={GoogleDriveInputScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}


