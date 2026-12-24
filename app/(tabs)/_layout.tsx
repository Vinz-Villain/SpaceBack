import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../src/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: Colors.background },
        headerTitleStyle: {
          color: Colors.text,
          fontSize: 20,
          fontWeight: '800',
        },
        headerShadowVisible: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          backgroundColor: Colors.background,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Laporan',
          headerTitle: 'SpaceBack',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pie-chart-outline" size={size} color={String(color ?? Colors.textMuted)} />
          ),
        }}
      />
      <Tabs.Screen
        name="swipe"
        options={{
          title: 'Geser',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="layers-outline" size={size} color={String(color ?? Colors.textMuted)} />
          ),
        }}
      />
      <Tabs.Screen
        name="list"
        options={{
          title: 'Daftar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list-outline" size={size} color={String(color ?? Colors.textMuted)} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Riwayat',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="time-outline" size={size} color={String(color ?? Colors.textMuted)} />
          ),
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          title: 'Bantuan',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="help-circle-outline" size={size} color={String(color ?? Colors.textMuted)} />
          ),
        }}
      />
    </Tabs>
  );
}
