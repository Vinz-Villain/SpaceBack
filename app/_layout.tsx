import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Colors } from '../src/theme';
import { useShrinkStore } from '../src/store/useShrinkStore';

export default function RootLayout() {
  const refreshHistory = useShrinkStore((s) => s.refreshHistory);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Kembali' }} />
        <Stack.Screen
          name="item/[id]"
          options={{
            headerShown: true,
            title: 'Detail Media',
            headerBackTitle: 'Kembali',
            headerTintColor: Colors.primary,
            headerStyle: { backgroundColor: Colors.background },
            headerTitleStyle: { color: Colors.text, fontWeight: '700' },
            headerShadowVisible: false,
          }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
