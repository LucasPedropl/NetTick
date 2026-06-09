import { NavigationProp } from '@react-navigation/native';
import { RootStackParamList } from '../components/RoomScreen';

/**
 * Retorna à sala ativa preservando o estado e rolando para a aba de reprodução.
 */
export const returnToActiveRoom = (navigation: NavigationProp<RootStackParamList>) => {
  navigation.navigate({
    name: 'MainTabs',
    params: { scrollToRoom: true },
    merge: true,
  });
};
