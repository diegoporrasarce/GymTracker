import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Header } from '@/components/Header';

export default function Screen() {
  return (
    <View style={{ flex: 1 }}>
      <Header title="Próximamente" />
      <Text style={{ padding: 24 }}>En construcción</Text>
    </View>
  );
}
