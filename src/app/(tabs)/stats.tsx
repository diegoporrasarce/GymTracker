import { View } from 'react-native';
import { Text } from 'react-native-paper';

export default function Screen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="titleLarge">Estadísticas</Text>
    </View>
  );
}
